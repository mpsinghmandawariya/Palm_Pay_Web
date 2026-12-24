import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


# Biometric Embedding Dimensions (640 LBP + 384 HOG + 256 Gabor = 1280)
EMBEDDING_DIM = 1280
IMAGE_SIZE = 224
CAMERA_INDEX = int(os.getenv("CAMERA_INDEX", "0"))

# Biometric Match Thresholds (synchronized via env with backend/.env)
MATCH_THRESHOLD_VERIFY = _env_float("MATCH_THRESHOLD_VERIFY", 0.65)
MATCH_THRESHOLD_IDENTIFY = _env_float("MATCH_THRESHOLD_IDENTIFY", 0.78)
MATCH_THRESHOLD_IDENTIFY_MARGIN = _env_float("MATCH_THRESHOLD_IDENTIFY_MARGIN", 0.04)
MATCH_THRESHOLD = MATCH_THRESHOLD_IDENTIFY  # Alias for offline recognize.py

# Quality & Presentation Attack Detection (PAD) Gates
MIN_REGISTRATION_QUALITY = _env_float("MIN_REGISTRATION_QUALITY", 0.35)
MIN_VERIFY_QUALITY = _env_float("MIN_VERIFY_QUALITY", 0.25)
MIN_LIVENESS_SCORE = _env_float("MIN_LIVENESS_SCORE", 0.45)

# Offline Dataset & Tooling Paths
DATASET_DIR = os.path.join(BASE_DIR, "dataset")
EMBEDDING_DB = os.path.join(BASE_DIR, "embeddings", "embeddings.pkl")
CAPTURE_DELAY_SECONDS = 1.5
CAPTURE_IMAGES_PER_SESSION = 20
