import os
import time
import json
from contextlib import asynccontextmanager
import cv2
import numpy as np
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from config import (
    IMAGE_SIZE,
    EMBEDDING_DIM,
    MATCH_THRESHOLD_VERIFY,
    MATCH_THRESHOLD_IDENTIFY,
    MATCH_THRESHOLD_IDENTIFY_MARGIN,
    MIN_REGISTRATION_QUALITY,
    MIN_VERIFY_QUALITY,
    MIN_LIVENESS_SCORE,
)
from palm_utils import (
    create_hands,
    extract_palm_detailed,
    cosine_similarity,
    assess_quality_details,
    detect_liveness,
)
from embedding import get_embedding, get_fine_tuned_model

START_TIME = time.time()

print("Initializing Biometric ML Pipeline (MediaPipe + CLAHE + LBP/HOG/Gabor 1280-d)...")
HANDS_DETECTOR = create_hands(static_image_mode=True, max_num_hands=2)

# Warm up feature extractor with a textured synthetic frame so first inference is sub-20ms
_dummy_img = np.full((IMAGE_SIZE, IMAGE_SIZE, 3), 128, dtype=np.uint8)
cv2.line(_dummy_img, (40, 80), (180, 120), (45, 45, 45), 3)
try:
    _ = get_embedding(_dummy_img)
except Exception as e:
    print(f"[WARN] Embedding warm-up skipped ({e}); service will still start.")
print("ML Models loaded and ready.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    try:
        HANDS_DETECTOR.close()
    except Exception:
        pass


app = FastAPI(
    title="Palm Pay ML Biometric Engine",
    version="2.4.0",
    description="Enterprise Discriminative Palm Identification, Alignment & Anti-Spoof Service",
    lifespan=lifespan,
)

# CORS explicit allow-list
allowed_origins_env = os.getenv(
    "ML_ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000,http://127.0.0.1:5000,http://localhost,http://127.0.0.1",
)
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    print("Unhandled ML service error:", exc)
    return JSONResponse(status_code=500, content={"detail": f"Internal ML Error: {str(exc)}"})


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": True,
        "engine": "mediapipe-palmcore-lbp-hog-gabor-v2",
        "fine_tuned_active": get_fine_tuned_model() is not None,
        "embedding_dim": EMBEDDING_DIM,
        "uptime_seconds": round(time.time() - START_TIME, 1),
        "verify_threshold": MATCH_THRESHOLD_VERIFY,
        "identify_threshold": MATCH_THRESHOLD_IDENTIFY,
        "min_liveness_score": MIN_LIVENESS_SCORE,
    }


def process_image_file(contents: bytes):
    if not contents:
        return None
    image_array = np.frombuffer(contents, dtype=np.uint8)
    return cv2.imdecode(image_array, cv2.IMREAD_COLOR)


async def _decode_and_extract_palm(file: UploadFile, empty_detail="Empty image file received"):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Invalid image content type")
    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail=empty_detail)
    image = process_image_file(contents)
    if image is None:
        raise HTTPException(status_code=400, detail="Corrupted or unreadable image file")
    meta = extract_palm_detailed(image, HANDS_DETECTOR)
    return image, meta


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    """
    Fast optical pre-flight check: evaluates hand presence, alignment, quality, and liveness
    for live UI coaching without storing or comparing embeddings.
    """
    t0 = time.perf_counter()
    _, meta = await _decode_and_extract_palm(file)
    num_hands = meta["hand_count"]

    if num_hands == 0:
        return {
            "detected": False,
            "hand_count": 0,
            "handedness": "Unknown",
            "quality_score": 0.0,
            "liveness_score": 0.0,
            "ready": False,
            "hint": "No hand detected. Hold your open palm facing the camera inside the guide.",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    if num_hands > 1:
        return {
            "detected": False,
            "hand_count": num_hands,
            "handedness": "Unknown",
            "quality_score": 0.0,
            "liveness_score": 0.0,
            "ready": False,
            "hint": "Multiple hands detected. Place only one open hand in the frame.",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    palm = meta["palm"]
    quality_score, hint = assess_quality_details(palm)
    liveness_score = detect_liveness(palm)
    ready = bool(quality_score >= MIN_REGISTRATION_QUALITY and liveness_score >= MIN_LIVENESS_SCORE)

    if liveness_score < MIN_LIVENESS_SCORE:
        hint = "Low skin micro-texture (liveness check failed). Present a real 3D hand."

    return {
        "detected": True,
        "hand_count": 1,
        "handedness": meta["handedness"],
        "confidence": meta["confidence"],
        "rotation_deg": meta["rotation_deg"],
        "quality_score": quality_score,
        "liveness_score": liveness_score,
        "ready": ready,
        "hint": hint,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
    }


@app.post("/register")
async def register(file: UploadFile = File(...)):
    """
    1:1 Enrollment Pipeline:
    Extracts rotation-normalized 1280-d biometric embedding in memory.
    """
    t0 = time.perf_counter()
    _, meta = await _decode_and_extract_palm(file)
    num_hands = meta["hand_count"]

    if num_hands == 0:
        raise HTTPException(
            status_code=422,
            detail="No hand detected in the frame. Place your open palm clearly inside the guide.",
        )

    if num_hands > 1:
        raise HTTPException(
            status_code=422,
            detail="Multiple hands detected. Please place only one hand in the frame.",
        )

    palm = meta["palm"]
    quality_score, quality_hint = assess_quality_details(palm)
    liveness_score = detect_liveness(palm)

    if quality_score < MIN_REGISTRATION_QUALITY:
        raise HTTPException(
            status_code=422,
            detail=f"Image quality score ({quality_score:.2f}) is below minimum threshold ({MIN_REGISTRATION_QUALITY:.2f}). {quality_hint}.",
        )

    if liveness_score < MIN_LIVENESS_SCORE:
        raise HTTPException(
            status_code=422,
            detail=f"Anti-spoofing check failed (Liveness: {liveness_score:.2f} < {MIN_LIVENESS_SCORE:.2f}). Real 3D hand required.",
        )

    embedding = get_embedding(palm)
    if embedding is None or len(embedding) != EMBEDDING_DIM:
        raise HTTPException(status_code=500, detail=f"Failed to extract {EMBEDDING_DIM}-d biometric feature vector")

    return {
        "success": True,
        "embedding": embedding.tolist(),
        "quality_score": quality_score,
        "quality_hint": quality_hint,
        "liveness_score": liveness_score,
        "handedness": meta["handedness"],
        "rotation_deg": meta["rotation_deg"],
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
    }


@app.post("/verify")
async def verify(
    file: UploadFile = File(...),
    target_embedding: str = Form(...),
):
    """
    1:1 Verification Pipeline:
    Compares live palm scan against a single user's stored 1280-d embedding.
    """
    t0 = time.perf_counter()
    try:
        stored_vector = json.loads(target_embedding)
        if not isinstance(stored_vector, list) or len(stored_vector) != EMBEDDING_DIM:
            raise ValueError(f"Target embedding must be a {EMBEDDING_DIM}-dimensional float array")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid target embedding format: {str(e)}")

    _, meta = await _decode_and_extract_palm(file)
    num_hands = meta["hand_count"]

    if num_hands == 0:
        raise HTTPException(status_code=422, detail="No palm detected in frame. Hold your open hand over the camera.")

    if num_hands > 1:
        raise HTTPException(status_code=422, detail="Multiple hands detected in frame.")

    palm = meta["palm"]
    quality_score, quality_hint = assess_quality_details(palm)
    liveness_score = detect_liveness(palm)

    if quality_score < MIN_VERIFY_QUALITY:
        raise HTTPException(
            status_code=422,
            detail=f"Image quality too low ({quality_score:.2f} < {MIN_VERIFY_QUALITY:.2f}). {quality_hint}.",
        )

    if liveness_score < MIN_LIVENESS_SCORE:
        raise HTTPException(
            status_code=422,
            detail=f"Anti-spoofing check failed (Liveness: {liveness_score:.2f} < {MIN_LIVENESS_SCORE:.2f}). Real 3D hand required.",
        )

    live_embedding = get_embedding(palm)
    if live_embedding is None:
        raise HTTPException(status_code=500, detail="Failed to compute live palm embedding")

    score = cosine_similarity(live_embedding, stored_vector)
    is_verified = bool(score >= MATCH_THRESHOLD_VERIFY)

    return {
        "verified": is_verified,
        "score": round(float(score), 4),
        "quality_score": quality_score,
        "quality_hint": quality_hint,
        "liveness_score": liveness_score,
        "threshold": MATCH_THRESHOLD_VERIFY,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
    }


@app.post("/identify")
async def identify(
    file: UploadFile = File(...),
    candidates: str = Form(...),
    threshold: float = Form(MATCH_THRESHOLD_IDENTIFY),
):
    """
    1:N Identification Pipeline:
    Enforces quality & PAD anti-spoofing before vectorized cosine matching and ambiguity margin check.
    """
    t0 = time.perf_counter()
    try:
        candidate_list = json.loads(candidates)
        if not isinstance(candidate_list, list) or len(candidate_list) == 0:
            raise ValueError("Candidates list cannot be empty")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid candidates format: {str(e)}")

    _, meta = await _decode_and_extract_palm(file)
    num_hands = meta["hand_count"]

    if num_hands == 0:
        raise HTTPException(status_code=422, detail="No palm detected in frame. Hold hand steady over scanner.")

    if num_hands > 1:
        raise HTTPException(status_code=422, detail="Multiple hands detected. Scanner requires exactly one palm.")

    palm = meta["palm"]
    quality_score, quality_hint = assess_quality_details(palm)
    liveness_score = detect_liveness(palm)

    if quality_score < MIN_VERIFY_QUALITY:
        raise HTTPException(
            status_code=422,
            detail=f"Image quality too low ({quality_score:.2f} < {MIN_VERIFY_QUALITY:.2f}). {quality_hint}.",
        )

    if liveness_score < MIN_LIVENESS_SCORE:
        raise HTTPException(
            status_code=422,
            detail=f"Anti-spoofing check failed (Liveness: {liveness_score:.2f} < {MIN_LIVENESS_SCORE:.2f}). Real 3D hand required.",
        )

    live_embedding = get_embedding(palm)
    if live_embedding is None:
        raise HTTPException(status_code=500, detail="Failed to extract palm features")

    # Vectorized 1:N Cosine Search
    valid_ids = []
    valid_vecs = []
    for cand in candidate_list:
        cand_id = cand.get("id") or cand.get("userId")
        cand_vec = cand.get("embedding")
        if not cand_id or not isinstance(cand_vec, list) or len(cand_vec) != EMBEDDING_DIM:
            continue
        vec_np = np.asarray(cand_vec, dtype=np.float32)
        vnorm = float(np.linalg.norm(vec_np))
        if vnorm > 1e-8:
            valid_ids.append(str(cand_id))
            valid_vecs.append(vec_np / vnorm)

    if not valid_ids:
        return {
            "match": None,
            "best_score": 0.0,
            "threshold": threshold,
            "quality_score": quality_score,
            "liveness_score": liveness_score,
            "candidates_evaluated": 0,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    matrix = np.stack(valid_vecs, axis=0)
    scores = matrix @ live_embedding
    order = np.argsort(scores)[::-1]
    best_idx = int(order[0])
    best_score = float(scores[best_idx])
    second_best = float(scores[int(order[1])]) if len(order) > 1 else -1.0
    margin = best_score - second_best if len(order) > 1 else 1.0

    # Prevent false identification when two candidates score nearly identically just over threshold
    is_clear_winner = len(order) == 1 or margin >= MATCH_THRESHOLD_IDENTIFY_MARGIN or best_score >= (threshold + 0.08)

    if best_score >= threshold and is_clear_winner:
        return {
            "match": {
                "id": valid_ids[best_idx],
                "score": round(best_score, 4),
                "margin": round(float(margin), 4),
            },
            "quality_score": quality_score,
            "liveness_score": liveness_score,
            "candidates_evaluated": len(valid_ids),
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    return {
        "match": None,
        "best_score": round(max(best_score, 0.0), 4),
        "threshold": threshold,
        "quality_score": quality_score,
        "liveness_score": liveness_score,
        "candidates_evaluated": len(valid_ids),
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
    }