"""
Model loader — loads all three AI models once at startup and reuses them.
"""
from tensorflow.keras.applications.efficientnet import preprocess_input
import logging
import os

import numpy as np
from PIL import Image

logger = logging.getLogger(__name__)

# ─── Class labels ─────────────────────────────────────────────────────────────

EYE_CLASSES = ["Normal", "Diabetic Retinopathy", "Glaucoma", "AMD"]
GLAUCOMA_SEVERITY_CLASSES = ["Mild", "Moderate", "Severe"]
EAR_CLASSES = ["Normal", "Otitis Media", "Ear Infection", "Eardrum Damage"]

# ─── Model store ──────────────────────────────────────────────────────────────

_models: dict = {
    "eye": None,
    "glaucoma_severity": None,
    "ear": None,
}

INPUT_SIZE = (224, 224)


def _load_model(path: str):
    """Try multiple ways to load a Keras .h5 model — handles TF 2.x and standalone Keras."""
    # Method 1: standalone keras (pip install keras)
    try:
        import keras
        return keras.models.load_model(path, compile=False)
    except Exception:
        pass

    # Method 2: tf.keras (older TF 2.x)
    try:
        import tensorflow as tf
        return tf.keras.models.load_model(path, compile=False)
    except Exception:
        pass

    # Method 3: tf_keras compatibility shim
    try:
        import tf_keras
        return tf_keras.models.load_model(path, compile=False)
    except Exception:
        pass

    raise RuntimeError("No working Keras loader found. Install: pip install keras")


def load_all_models():
    """Load all models at startup. Called once from main.py lifespan."""
    os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"

    base_dir = os.path.join(os.path.dirname(__file__), "..", "models")

    paths = {
        "eye": os.path.join(base_dir, "eye_model.h5"),
        "glaucoma_severity": os.path.join(base_dir, "glaucoma_severity_model.h5"),
        "ear": os.path.join(base_dir, "ear_disease_model.h5"),
    }

    for key, path in paths.items():
        abs_path = os.path.abspath(path)
        if not os.path.exists(abs_path):
            logger.warning(f"Model file not found: {abs_path}")
            continue
        try:
            logger.info(f"Loading {key} model from {abs_path}…")
            _models[key] = _load_model(abs_path)
            logger.info(f"{key} model loaded ✓")
        except Exception as exc:
            logger.error(f"Failed to load {key} model: {exc}")


def get_models() -> dict:
    return _models


# ─── Preprocessing ───────────────────────────────────────────────────────────

def preprocess_image(image_path: str) -> np.ndarray:
    """Load and preprocess an image for model inference."""
    img = Image.open(image_path).convert("RGB")
    img = img.resize(INPUT_SIZE, Image.LANCZOS)
    arr = np.array(img, dtype=np.float32)
    arr = preprocess_input(arr)
    return np.expand_dims(arr, axis=0)


# ─── Prediction helpers ───────────────────────────────────────────────────────

def predict_eye(image_path: str) -> dict:
    model = _models.get("eye")
    if model is None:
        raise RuntimeError("Eye model not loaded")

    arr = preprocess_image(image_path)
    probs = model.predict(arr, verbose=0)[0]

    idx = int(np.argmax(probs))
    disease = EYE_CLASSES[idx]
    confidence = float(probs[idx]) * 100

    all_preds = {cls: round(float(p) * 100, 2) for cls, p in zip(EYE_CLASSES, probs)}

    result = {
        "disease": disease,
        "confidence": round(confidence, 2),
        "all_predictions": all_preds,
        "severity": None,
        "severity_confidence": None,
    }

    # If glaucoma detected, also run severity model
    if disease == "Glaucoma" and _models.get("glaucoma_severity") is not None:
        sev_model = _models["glaucoma_severity"]
        sev_probs = sev_model.predict(arr, verbose=0)[0]
        sev_idx = int(np.argmax(sev_probs))
        result["severity"] = GLAUCOMA_SEVERITY_CLASSES[sev_idx]
        result["severity_confidence"] = round(float(sev_probs[sev_idx]) * 100, 2)

    return result


def predict_ear(image_path: str) -> dict:
    model = _models.get("ear")
    if model is None:
        raise RuntimeError("Ear model not loaded")

    arr = preprocess_image(image_path)
    probs = model.predict(arr, verbose=0)[0]

    idx = int(np.argmax(probs))
    disease = EAR_CLASSES[idx]
    confidence = float(probs[idx]) * 100

    all_preds = {cls: round(float(p) * 100, 2) for cls, p in zip(EAR_CLASSES, probs)}

    return {
        "disease": disease,
        "confidence": round(confidence, 2),
        "all_predictions": all_preds,
    }
