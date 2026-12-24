import os
import sys
import json
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
import numpy as np
import cv2

import app as ml_app
from app import app
from config import (
    IMAGE_SIZE,
    EMBEDDING_DIM,
    MATCH_THRESHOLD_VERIFY,
    MATCH_THRESHOLD_IDENTIFY,
    MIN_REGISTRATION_QUALITY,
    MIN_LIVENESS_SCORE,
)
from embedding import get_embedding
from palm_utils import cosine_similarity, assess_quality, assess_quality_details, detect_liveness

client = TestClient(app)


def create_synthetic_palm_bytes(pattern_type="horizontal", skin_color=(190, 170, 150), angle=0.0):
    """
    Generates synthetic 224x224 RGB palm image with distinct principal creases.
    """
    img = np.full((IMAGE_SIZE, IMAGE_SIZE, 3), skin_color, dtype=np.uint8)
    cv2.ellipse(
        img,
        (112, 112),
        (75, 90),
        0,
        0,
        360,
        (skin_color[0] - 15, skin_color[1] - 15, skin_color[2] - 15),
        -1,
    )

    if pattern_type == "horizontal":
        for y in [65, 90, 115, 140, 165]:
            cv2.line(img, (45, y), (175, y), (35, 25, 20), 3)
    elif pattern_type == "diagonal":
        for offset in [-60, -30, 0, 30, 60]:
            cv2.line(img, (45 + offset, 45), (175 + offset, 175), (35, 25, 20), 3)
    elif pattern_type == "vertical":
        for x in [65, 90, 115, 140, 165]:
            cv2.line(img, (x, 45), (x, 175), (35, 25, 20), 3)
    elif pattern_type == "sparse_diag":
        for (p1, p2) in [((40, 60), (160, 180)), ((60, 40), (180, 160)), ((30, 110), (170, 130))]:
            cv2.line(img, p1, p2, (35, 25, 20), 3)

    if abs(angle) > 0.01:
        rot = cv2.getRotationMatrix2D((112, 112), angle, 1.0)
        img = cv2.warpAffine(img, rot, (IMAGE_SIZE, IMAGE_SIZE), borderMode=cv2.BORDER_REPLICATE)

    _, encoded = cv2.imencode(".jpg", img)
    return encoded.tobytes(), img


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["embedding_dim"] == EMBEDDING_DIM
    assert data["verify_threshold"] == MATCH_THRESHOLD_VERIFY
    assert data["identify_threshold"] == MATCH_THRESHOLD_IDENTIFY
    assert "engine" in data


def test_register_invalid_file_type():
    response = client.post(
        "/register",
        files={"file": ("test.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400


def test_register_empty_file():
    response = client.post(
        "/register",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert response.status_code == 400


def test_verify_malformed_target_embedding():
    image_bytes, _ = create_synthetic_palm_bytes("horizontal")
    response = client.post(
        "/verify",
        files={"file": ("palm.jpg", image_bytes, "image/jpeg")},
        data={"target_embedding": "not-a-json-array"},
    )
    assert response.status_code == 400


def test_identify_empty_candidates():
    image_bytes, _ = create_synthetic_palm_bytes("horizontal")
    response = client.post(
        "/identify",
        files={"file": ("palm.jpg", image_bytes, "image/jpeg")},
        data={"candidates": "[]"},
    )
    assert response.status_code == 400


def test_embedding_dimension_and_unit_norm():
    _, img_a = create_synthetic_palm_bytes("horizontal")
    emb = get_embedding(img_a)
    assert len(emb) == EMBEDDING_DIM
    assert np.isclose(np.linalg.norm(emb), 1.0, atol=1e-4)


def test_embedding_discriminability_and_illumination_invariance():
    _, img_a1 = create_synthetic_palm_bytes("horizontal", skin_color=(190, 170, 150))
    _, img_a_dark = create_synthetic_palm_bytes("horizontal", skin_color=(150, 130, 110))
    _, img_b = create_synthetic_palm_bytes("diagonal", skin_color=(190, 170, 150))
    _, img_c = create_synthetic_palm_bytes("vertical", skin_color=(190, 170, 150))
    _, img_d = create_synthetic_palm_bytes("sparse_diag", skin_color=(190, 170, 150))

    emb_a1 = get_embedding(img_a1)
    emb_a2 = get_embedding(img_a_dark)
    emb_b = get_embedding(img_b)
    emb_c = get_embedding(img_c)
    emb_d = get_embedding(img_d)

    same_score = cosine_similarity(emb_a1, emb_a2)
    diff_ab = cosine_similarity(emb_a1, emb_b)
    diff_ac = cosine_similarity(emb_a1, emb_c)
    diff_ad = cosine_similarity(emb_a1, emb_d)

    print(
        f"\n[BIOMETRIC METRICS] Same(bright shift)={same_score:.4f} | "
        f"Impostor(A-B)={diff_ab:.4f} | Impostor(A-C)={diff_ac:.4f} | Impostor(A-D)={diff_ad:.4f}"
    )

    assert same_score >= 0.90, f"Same palm consistency failed: {same_score:.4f}"
    assert diff_ab < MATCH_THRESHOLD_VERIFY, f"Impostor B crossed verify threshold: {diff_ab:.4f}"
    assert diff_ac < MATCH_THRESHOLD_VERIFY, f"Impostor C crossed verify threshold: {diff_ac:.4f}"
    assert diff_ad < MATCH_THRESHOLD_VERIFY, f"Impostor D crossed verify threshold: {diff_ad:.4f}"


def test_quality_and_anti_spoofing_gates():
    blank = np.zeros((IMAGE_SIZE, IMAGE_SIZE, 3), dtype=np.uint8)
    quality, hint = assess_quality_details(blank)
    assert quality < MIN_REGISTRATION_QUALITY
    assert len(hint) > 5

    flat_photo = np.full((IMAGE_SIZE, IMAGE_SIZE, 3), 128, dtype=np.uint8)
    assert detect_liveness(flat_photo) < MIN_LIVENESS_SCORE

    _, rich_palm = create_synthetic_palm_bytes("horizontal")
    assert assess_quality(rich_palm) >= MIN_REGISTRATION_QUALITY
    assert detect_liveness(rich_palm) >= MIN_LIVENESS_SCORE


def test_analyze_register_verify_identify_endpoints_and_pad_block():
    img_bytes_a, img_a = create_synthetic_palm_bytes("horizontal")
    img_bytes_b, img_b = create_synthetic_palm_bytes("diagonal")
    flat = np.full((IMAGE_SIZE, IMAGE_SIZE, 3), 128, dtype=np.uint8)
    _, flat_encoded = cv2.imencode(".jpg", flat)
    flat_bytes = flat_encoded.tobytes()

    # Real no-hand rejection
    r_nohand = client.post("/register", files={"file": ("flat.jpg", flat_bytes, "image/jpeg")})
    assert r_nohand.status_code == 422

    # Simulated ROI extraction to exercise full HTTP pipeline for /analyze, /register, /verify, /identify
    def _mock_extract(img, _detector):
        return {
            "palm": cv2.resize(img, (IMAGE_SIZE, IMAGE_SIZE)),
            "hand_count": 1,
            "handedness": "Right",
            "confidence": 0.98,
            "rotation_deg": 1.2,
        }

    with patch.object(ml_app, "extract_palm_detailed", side_effect=_mock_extract):
        # 1. Analyze endpoint
        az = client.post("/analyze", files={"file": ("palm.jpg", img_bytes_a, "image/jpeg")})
        assert az.status_code == 200
        assert az.json()["ready"] is True
        assert az.json()["handedness"] == "Right"

        # 2. Register A and B
        reg_a = client.post("/register", files={"file": ("a.jpg", img_bytes_a, "image/jpeg")})
        reg_b = client.post("/register", files={"file": ("b.jpg", img_bytes_b, "image/jpeg")})
        assert reg_a.status_code == 200
        assert reg_b.status_code == 200
        vec_a = reg_a.json()["embedding"]
        vec_b = reg_b.json()["embedding"]
        assert len(vec_a) == EMBEDDING_DIM

        # 3. Verify 1:1 genuine vs impostor
        ver_ok = client.post(
            "/verify",
            files={"file": ("a.jpg", img_bytes_a, "image/jpeg")},
            data={"target_embedding": json.dumps(vec_a)},
        )
        assert ver_ok.status_code == 200
        assert ver_ok.json()["verified"] is True

        ver_bad = client.post(
            "/verify",
            files={"file": ("b.jpg", img_bytes_b, "image/jpeg")},
            data={"target_embedding": json.dumps(vec_a)},
        )
        assert ver_bad.status_code == 200
        assert ver_bad.json()["verified"] is False

        # 4. Identify 1:N match + PAD liveness enforcement
        candidates = [
            {"id": "user_a", "embedding": vec_a},
            {"id": "user_b", "embedding": vec_b},
        ]
        ident_b = client.post(
            "/identify",
            files={"file": ("b.jpg", img_bytes_b, "image/jpeg")},
            data={"candidates": json.dumps(candidates), "threshold": str(MATCH_THRESHOLD_IDENTIFY)},
        )
        assert ident_b.status_code == 200
        assert ident_b.json()["match"]["id"] == "user_b"
        assert ident_b.json()["liveness_score"] >= MIN_LIVENESS_SCORE

        # Spoof flat printout MUST be blocked in /identify (previously bypassed!)
        ident_spoof = client.post(
            "/identify",
            files={"file": ("flat.jpg", flat_bytes, "image/jpeg")},
            data={"candidates": json.dumps(candidates)},
        )
        assert ident_spoof.status_code == 422


class TestBiometricSuite(unittest.TestCase):
    def test_all(self):
        for name, fn in list(globals().items()):
            if name.startswith("test_") and callable(fn):
                fn()


if __name__ == "__main__":
    unittest.main()
