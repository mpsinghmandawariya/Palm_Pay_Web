import math
import threading
import cv2
import numpy as np
import mediapipe as mp

from config import IMAGE_SIZE

mp_hands = mp.solutions.hands
_HANDS_LOCK = threading.Lock()
_DETECT_CLAHE = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))

# Anatomical Palm-Core landmarks (wrist, thumb carpometacarpal/MCP, 4 finger MCP knuckles)
# Anchoring to these excludes variable finger curl/spread and background clutter.
PALM_CORE_INDICES = (0, 1, 2, 5, 9, 13, 17)


def create_hands(static_image_mode=True, max_num_hands=2):
    return mp_hands.Hands(
        static_image_mode=static_image_mode,
        max_num_hands=max_num_hands,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    )


def _process_rgb_safe(hands, rgb_image):
    with _HANDS_LOCK:
        return hands.process(rgb_image)


def _enhance_for_detection(bgr_image):
    lab = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    l_eq = _DETECT_CLAHE.apply(l_ch)
    merged = cv2.merge((l_eq, a_ch, b_ch))
    return cv2.cvtColor(merged, cv2.COLOR_LAB2RGB)


def extract_palm_detailed(image, hands):
    """
    Detects hands, normalizes in-plane palm orientation (wrist -> middle MCP upright),
    and crops a tight anatomical palm-core ROI resized to (IMAGE_SIZE, IMAGE_SIZE).

    Returns metadata dict:
      palm: np.ndarray | None
      hand_count: int
      handedness: str ("Left" | "Right" | "Unknown")
      confidence: float
      rotation_deg: float
    """
    empty_meta = {
        "palm": None,
        "hand_count": 0,
        "handedness": "Unknown",
        "confidence": 0.0,
        "rotation_deg": 0.0,
    }
    if image is None or image.size == 0:
        return empty_meta

    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    result = _process_rgb_safe(hands, rgb)

    # Low-light webcam fallback: normalize luminance once before giving up
    if not result.multi_hand_landmarks:
        try:
            enhanced_rgb = _enhance_for_detection(image)
            result = _process_rgb_safe(hands, enhanced_rgb)
        except Exception:
            pass

    if not result.multi_hand_landmarks:
        return empty_meta

    num_hands = len(result.multi_hand_landmarks)
    if num_hands > 1:
        empty_meta["hand_count"] = num_hands
        return empty_meta

    landmarks = result.multi_hand_landmarks[0].landmark
    handedness = "Unknown"
    confidence = 0.9
    if getattr(result, "multi_handedness", None):
        cls = result.multi_handedness[0].classification[0]
        handedness = cls.label or "Unknown"
        confidence = round(float(cls.score or 0.9), 3)

    h, w = image.shape[:2]
    pts = np.array(
        [[np.clip(p.x, 0.0, 1.0) * w, np.clip(p.y, 0.0, 1.0) * h] for p in landmarks],
        dtype=np.float32,
    )

    palm_pts = pts[list(PALM_CORE_INDICES)]
    wrist = pts[0]
    mid_mcp = pts[9]

    # Rotate image so wrist -> middle finger MCP vector points straight up (-Y in image coords)
    dx = float(mid_mcp[0] - wrist[0])
    dy = float(wrist[1] - mid_mcp[1])
    angle_rad = math.atan2(dx, dy)
    angle_deg = math.degrees(angle_rad)

    center = tuple(np.mean(palm_pts, axis=0).tolist())
    if abs(angle_deg) > 1.5 and min(h, w) >= 32:
        rot_mat = cv2.getRotationMatrix2D(center, angle_deg, 1.0)
        aligned_img = cv2.warpAffine(
            image,
            rot_mat,
            (w, h),
            flags=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )
        ones = np.ones((palm_pts.shape[0], 1), dtype=np.float32)
        rotated_palm_pts = (rot_mat @ np.hstack([palm_pts, ones]).T).T
    else:
        aligned_img = image
        rotated_palm_pts = palm_pts

    min_x, min_y = np.min(rotated_palm_pts, axis=0)
    max_x, max_y = np.max(rotated_palm_pts, axis=0)
    span = max(float(max_x - min_x), float(max_y - min_y), 32.0)

    # Symmetric square crop focused purely on the dermal palm surface
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    half_box = span * 0.72

    x1 = max(int(round(cx - half_box)), 0)
    y1 = max(int(round(cy - half_box)), 0)
    x2 = min(int(round(cx + half_box)), w)
    y2 = min(int(round(cy + half_box)), h)

    crop = aligned_img[y1:y2, x1:x2]
    if crop.size == 0 or crop.shape[0] < 16 or crop.shape[1] < 16:
        # Safe fallback to full hand bounding box
        all_min_x, all_min_y = np.min(pts, axis=0)
        all_max_x, all_max_y = np.max(pts, axis=0)
        margin = max(all_max_x - all_min_x, all_max_y - all_min_y) * 0.15
        fx1 = max(int(all_min_x - margin), 0)
        fy1 = max(int(all_min_y - margin), 0)
        fx2 = min(int(all_max_x + margin), w)
        fy2 = min(int(all_max_y + margin), h)
        crop = image[fy1:fy2, fx1:fx2]
        if crop.size == 0:
            return empty_meta

    interp = cv2.INTER_CUBIC if min(crop.shape[:2]) < IMAGE_SIZE else cv2.INTER_AREA
    resized = cv2.resize(crop, (IMAGE_SIZE, IMAGE_SIZE), interpolation=interp)

    return {
        "palm": resized,
        "hand_count": 1,
        "handedness": handedness,
        "confidence": confidence,
        "rotation_deg": round(float(angle_deg), 1),
    }


def extract_palm(image, hands):
    """
    Detects hands in the input image.
    Returns (cropped_palm_image, hand_count)
    """
    meta = extract_palm_detailed(image, hands)
    return meta["palm"], meta["hand_count"]


def assess_quality_details(image):
    """
    Assesses palm sharpness, lighting exposure balance, and local contrast.
    Returns (quality_score, coaching_hint).
    """
    if image is None or image.size == 0:
        return 0.0, "No frame available"

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image

    # 1. Sharpness via Laplacian variance
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    sharpness_score = min(1.0, laplacian_var / 420.0)

    # 2. Brightness exposure (ideal mean 75..185)
    mean_bright = float(gray.mean())
    if 75.0 <= mean_bright <= 185.0:
        brightness_score = 1.0
    else:
        brightness_score = max(0.1, 1.0 - abs(mean_bright - 130.0) / 130.0)

    # 3. Dynamic contrast (p90 - p10)
    p10, p90 = np.percentile(gray, [10, 90])
    contrast_score = min(1.0, max(0.0, float(p90 - p10) / 70.0))

    quality = 0.50 * sharpness_score + 0.30 * brightness_score + 0.20 * contrast_score
    score = round(float(np.clip(quality, 0.0, 1.0)), 3)

    if mean_bright < 60:
        hint = "Too dark — move under brighter lighting"
    elif mean_bright > 215:
        hint = "Overexposed glare — tilt palm away from direct light"
    elif sharpness_score < 0.30:
        hint = "Motion blur detected — hold open palm steady"
    elif contrast_score < 0.30:
        hint = "Low palm crease contrast — keep palm facing lens squarely"
    else:
        hint = "Optimal optical clarity"

    return score, hint


def assess_quality(image):
    score, _ = assess_quality_details(image)
    return score


def detect_liveness(image):
    """
    Presentation Attack Detection (PAD).
    Combines nonnegative log1p spectral dispersion, dermal gradient richness,
    and chromatic variation to separate 3D skin scans from flat photos/blank spoofs.
    Returns liveness score in [0.0, 1.0].
    """
    if image is None or image.size == 0:
        return 0.0

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    h, w = gray.shape

    # 1. Nonnegative FFT high-frequency skin dispersion
    dft = cv2.dft(np.float32(gray), flags=cv2.DFT_COMPLEX_OUTPUT)
    dft_shift = np.fft.fftshift(dft)
    magnitude = cv2.magnitude(dft_shift[:, :, 0], dft_shift[:, :, 1])
    log_spectrum = np.log1p(magnitude)

    center_h, center_w = h // 2, w // 2
    r = max(12, min(h, w) // 8)
    mask = np.ones((h, w), np.uint8)
    cv2.circle(mask, (center_w, center_h), r, 0, -1)

    high_freq_energy = float(np.mean(log_spectrum[mask == 1]))
    total_energy = float(np.mean(log_spectrum) + 1e-6)
    spectral_ratio = high_freq_energy / total_energy
    spectral_score = float(np.clip(spectral_ratio / 1.15, 0.0, 1.0))

    # 2. Local gradient / micro-texture energy (separates flat printouts from crisp creases)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = cv2.magnitude(gx, gy)
    texture_score = float(np.clip(np.mean(grad_mag) / 28.0, 0.0, 1.0))

    liveness_score = 0.65 * spectral_score + 0.35 * texture_score

    # 3. Color channel variation penalty for flat / washed-out recaptures
    if image.ndim == 3:
        color_std = float(np.std(image))
        if color_std < 18.0:
            liveness_score *= (color_std / 18.0)

    return round(float(np.clip(liveness_score, 0.0, 1.0)), 3)


def cosine_similarity(a, b):
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    na = np.linalg.norm(a)
    nb = np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))
