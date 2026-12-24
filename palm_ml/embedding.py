import os
import numpy as np
import cv2

from config import IMAGE_SIZE, EMBEDDING_DIM, BASE_DIR

_CLAHE = cv2.createCLAHE(clipLimit=2.8, tileGridSize=(8, 8))
_FINE_TUNED_MODEL = None
CHECKPOINT_PATH = os.path.join(BASE_DIR, "models", "palm_embedding_fine_tuned.keras")

# Dimension Partition: 640 (Active-Crease LBP) + 384 (Unsigned Crease HOG) + 256 (Zero-Mean Gabor Filters) = 1280
LBP_DIM = 640
HOG_DIM = 384
GABOR_DIM = 256
assert LBP_DIM + HOG_DIM + GABOR_DIM == EMBEDDING_DIM, f"Features must sum to {EMBEDDING_DIM}"

# Precompute Zero-Mean Multi-Orientation Gabor Wavelet Filter Bank once at startup
_GABOR_ANGLES = [
    0.0,
    np.pi / 8.0,
    np.pi / 4.0,
    3.0 * np.pi / 8.0,
    np.pi / 2.0,
    5.0 * np.pi / 8.0,
    3.0 * np.pi / 4.0,
    7.0 * np.pi / 8.0,
]
_GABOR_KERNELS = []
for _theta in _GABOR_ANGLES:
    _k = cv2.getGaborKernel((15, 15), 2.5, _theta, 9.5, 0.5, 0, ktype=cv2.CV_32F)
    # Remove DC sensitivity so skin tone & smooth background yield ~0 response
    _k = _k - np.mean(_k)
    _GABOR_KERNELS.append(_k)


def _l2_unit(vec: np.ndarray) -> np.ndarray:
    v = vec.astype(np.float32)
    norm = float(np.linalg.norm(v))
    if norm > 1e-8:
        return v / norm
    return v


def get_fine_tuned_model():
    """
    Loads fine-tuned metric learning checkpoint if present on disk.
    """
    global _FINE_TUNED_MODEL
    if _FINE_TUNED_MODEL is None and os.path.isfile(CHECKPOINT_PATH):
        try:
            import tensorflow as tf
            _FINE_TUNED_MODEL = tf.keras.models.load_model(CHECKPOINT_PATH, compile=False)
            print(f"[INFO] Loaded fine-tuned palm embedding model from {CHECKPOINT_PATH}")
        except Exception as e:
            print(f"[WARN] Could not load fine-tuned model ({e}). Using hybrid descriptor.")
    return _FINE_TUNED_MODEL


def preprocess_palm_roi(image):
    """
    Converts palm image to grayscale and applies CLAHE contrast enhancement
    to normalize lighting and skin tone while highlighting dermal ridges and creases.
    """
    if image is None or image.size == 0:
        raise ValueError("Empty image supplied.")

    if image.shape[0] != IMAGE_SIZE or image.shape[1] != IMAGE_SIZE:
        image = cv2.resize(image, (IMAGE_SIZE, IMAGE_SIZE), interpolation=cv2.INTER_AREA)

    if image.ndim == 2:
        gray = image
    elif image.shape[-1] == 4:
        gray = cv2.cvtColor(image[:, :, :3], cv2.COLOR_BGR2GRAY)
    elif image.shape[-1] == 3:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    else:
        raise ValueError("Unsupported image channel format.")

    return _CLAHE.apply(gray)


def extract_lbp_descriptor(gray_image):
    """
    Computes Crease-Weighted Spatial Local Binary Patterns across a 4x4 grid (640-d).
    Weights histogram contributions by local edge energy so uniform smooth-skin pixels
    cannot dominate similarity and cause high false-accept rates across individuals.
    """
    h, w = gray_image.shape
    lbp = np.zeros((h - 2, w - 2), dtype=np.uint8)
    center = gray_image[1:-1, 1:-1]

    neighbors = [(-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1)]
    for idx, (dy, dx) in enumerate(neighbors):
        shifted = gray_image[1 + dy:h - 1 + dy, 1 + dx:w - 1 + dx]
        lbp = lbp | ((shifted >= center).astype(np.uint8) << (7 - idx))

    # Down-weight flat skin regions via Sobel gradient energy gate
    gx = cv2.Sobel(gray_image, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray_image, cv2.CV_32F, 0, 1, ksize=3)
    grad_weights = cv2.magnitude(gx, gy)[1:-1, 1:-1]
    grad_weights = np.clip(grad_weights / 24.0, 0.02, 1.0).astype(np.float32)

    gh, gw = lbp.shape[0] // 4, lbp.shape[1] // 4
    histograms = []
    for r in range(4):
        for c in range(4):
            cell = lbp[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
            w_cell = grad_weights[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
            hist, _ = np.histogram(cell, bins=40, range=(0, 256), weights=w_cell)
            h_f = hist.astype(np.float32)
            h_f = h_f - np.mean(h_f)
            histograms.append(_l2_unit(h_f))

    return _l2_unit(np.concatenate(histograms))  # 640-d unit block


def extract_hog_descriptor(gray_image):
    """
    Computes Unsigned Directional Crease Gradient Histograms (0..180 deg)
    across 4x4 grid cells (384-d) with Gaussian denoising and L2-Hys normalization.
    """
    smoothed = cv2.GaussianBlur(gray_image, (3, 3), 0.7)
    gx = cv2.Sobel(smoothed, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(smoothed, cv2.CV_32F, 0, 1, ksize=3)
    mag, ang = cv2.cartToPolar(gx, gy, angleInDegrees=True)
    unsigned_ang = np.mod(ang, 180.0)

    gh, gw = gray_image.shape[0] // 4, gray_image.shape[1] // 4
    histograms = []
    for r in range(4):
        for c in range(4):
            cell_mag = mag[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
            cell_ang = unsigned_ang[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
            hist, _ = np.histogram(cell_ang, bins=24, range=(0, 180), weights=cell_mag)
            h_f = hist.astype(np.float32)
            h_f = h_f - np.mean(h_f)
            # L2-Hys clip to prevent isolated harsh edges from dominating
            h_f = _l2_unit(np.clip(h_f, -0.35 * (np.linalg.norm(h_f) + 1e-6), 0.35 * (np.linalg.norm(h_f) + 1e-6)))
            histograms.append(h_f)

    return _l2_unit(np.concatenate(histograms)[:HOG_DIM])  # 384-d unit block


def extract_gabor_descriptor(gray_image):
    """
    Applies precomputed zero-mean 2D Gabor Wavelet Filters across 8 principal angles (256-d).
    Normalizes orientation energy per spatial cell so distinct principal crease angles
    remain sharply orthogonal across subjects.
    """
    gray_f = cv2.GaussianBlur(gray_image, (3, 3), 0.6).astype(np.float32)
    responses = [np.abs(cv2.filter2D(gray_f, cv2.CV_32F, k)) for k in _GABOR_KERNELS]

    gh, gw = gray_f.shape[0] // 4, gray_f.shape[1] // 4
    gabor_cells = []

    for r in range(4):
        for c in range(4):
            cell_means = []
            cell_stds = []
            for filt in responses:
                cell = filt[r * gh:(r + 1) * gh, c * gw:(c + 1) * gw]
                cell_means.append(float(np.mean(cell)))
                cell_stds.append(float(np.std(cell)))
            # Mean-center orientation profiles per spatial cell for inter-class orthogonality
            m_vec = np.array(cell_means, dtype=np.float32)
            s_vec = np.array(cell_stds, dtype=np.float32)
            m_vec = m_vec - np.mean(m_vec)
            s_vec = s_vec - np.mean(s_vec)
            gabor_cells.append(np.concatenate([_l2_unit(m_vec), _l2_unit(s_vec)]))

    return _l2_unit(np.concatenate(gabor_cells)[:GABOR_DIM])  # 256-d unit block


def get_embedding(image):
    """
    Extracts a balanced 1280-dimensional discriminative palmprint biometric embedding:
    - If fine-tuned checkpoint exists: runs inference through trained metric network.
    - Otherwise computes balanced hybrid palm descriptor:
      1. Grayscale + CLAHE illumination normalization
      2. Crease-weighted LBP micro-texture descriptor (640-d, 28% weight)
      3. Unsigned directional crease HOG histograms (384-d, 38% weight)
      4. Zero-mean multi-orientation Gabor principal line filters (256-d, 34% weight)
      5. Unit hypersphere L2 normalization.
    """
    fine_tuned = get_fine_tuned_model()
    if fine_tuned is not None:
        if image.shape[0] != IMAGE_SIZE or image.shape[1] != IMAGE_SIZE:
            image = cv2.resize(image, (IMAGE_SIZE, IMAGE_SIZE), interpolation=cv2.INTER_AREA)
        if image.ndim == 2:
            image = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
        elif image.shape[-1] == 4:
            image = cv2.cvtColor(image[:, :, :3], cv2.COLOR_BGR2RGB)
        else:
            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        batch = np.expand_dims(image.astype(np.float32) / 255.0, axis=0)
        vec = fine_tuned.predict(batch, verbose=0)[0].astype(np.float32)
        return _l2_unit(vec)

    enhanced_gray = preprocess_palm_roi(image)

    lbp_feat = extract_lbp_descriptor(enhanced_gray)
    hog_feat = extract_hog_descriptor(enhanced_gray)
    gabor_feat = extract_gabor_descriptor(enhanced_gray)

    # Balanced family weighting prevents 640-d LBP from drowning 256-d Gabor principal lines
    combined = np.concatenate([
        0.53 * lbp_feat,   # sqrt(0.28)
        0.62 * hog_feat,   # sqrt(0.38)
        0.58 * gabor_feat, # sqrt(0.34)
    ]).astype(np.float32)
    combined = combined - np.mean(combined)
    norm = float(np.linalg.norm(combined))
    if norm == 0:
        raise ValueError("Generated embedding has zero norm.")

    return combined / norm
