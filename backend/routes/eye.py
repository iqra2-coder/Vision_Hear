"""
Eye module routes: predict, heatmap
"""
import json
import logging
import os
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from db.database import ScanHistory, get_db
from utils.heatmap import generate_gradcam_heatmap
from utils.image_validator import validate_image
from utils.model_loader import get_models, predict_eye

logger = logging.getLogger(__name__)
router = APIRouter()

UPLOAD_DIR = "uploads"


def _save_upload(file: UploadFile) -> str:
    """Save uploaded file and return its path."""
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "image.jpg")[1] or ".jpg"
    filename = f"{uuid.uuid4().hex}{ext}"
    path = os.path.join(UPLOAD_DIR, filename)
    content = file.file.read()
    with open(path, "wb") as f:
        f.write(content)
    return path


def _image_to_base64(path: str) -> str | None:
    """Encode an image file as base64 data URI."""
    try:
        import base64
        with open(path, "rb") as f:
            data = base64.b64encode(f.read()).decode()
        ext = os.path.splitext(path)[1].lstrip(".") or "png"
        mime = "image/jpeg" if ext.lower() in ("jpg", "jpeg") else f"image/{ext}"
        return f"data:{mime};base64,{data}"
    except Exception:
        return None


@router.post("/predict")
async def predict_eye_disease(
    image: UploadFile = File(...),
    user_id: str | None = Form(None),
    skip_validation: str = Form("false"),
    db: Session = Depends(get_db),
):
    """
    Accept a retina image, validate it, run prediction, generate heatmap.
    Returns prediction results with heatmap as base64.
    """
    # ── Save image ────────────────────────────────────────────────────────────
    image_path = _save_upload(image)

    try:
        # ── Validate image ────────────────────────────────────────────────────
        should_validate = skip_validation.lower() != "true"
        if should_validate:
            valid, reason = validate_image(image_path, "eye")
            if not valid:
                os.remove(image_path)
                raise HTTPException(
                    status_code=422,
                    detail={"error": "invalid_image", "message": f"Please upload a valid retina image. {reason}"},
                )

        # ── Predict ───────────────────────────────────────────────────────────
        result = predict_eye(image_path)

        # ── Heatmap ───────────────────────────────────────────────────────────
        heatmap_path = None
        heatmap_base64 = None
        models = get_models()
        if models.get("eye"):
            pred_idx = list(result["all_predictions"].keys()).index(result["disease"])
            heatmap_path = generate_gradcam_heatmap(models["eye"], image_path, pred_index=pred_idx)
            if heatmap_path:
                heatmap_base64 = _image_to_base64(heatmap_path)

        # ── Save to DB ────────────────────────────────────────────────────────
        uid = int(user_id) if user_id and user_id.isdigit() else None
        scan = ScanHistory(
            user_id=uid,
            scan_type="eye",
            primary_disease=result["disease"],
            confidence=result["confidence"],
            all_predictions=json.dumps(result["all_predictions"]),
            severity=result.get("severity"),
            severity_confidence=result.get("severity_confidence"),
            image_path=image_path,
            heatmap_path=heatmap_path,
        )
        db.add(scan)
        db.commit()
        db.refresh(scan)

        return {
            "success": True,
            "scan_id": scan.id,
            "module": "eye",
            "disease": result["disease"],
            "confidence": result["confidence"],
            "all_predictions": result["all_predictions"],
            "severity": result.get("severity"),
            "severity_confidence": result.get("severity_confidence"),
            "heatmap_base64": heatmap_base64,
            "heatmap_url": f"/heatmaps/{os.path.basename(heatmap_path)}" if heatmap_path else None,
        }

    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"Eye prediction error: {exc}", exc_info=True)
        # Clean up on unexpected error
        if os.path.exists(image_path):
            os.remove(image_path)
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(exc)}")
