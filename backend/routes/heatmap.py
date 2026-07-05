"""
Heatmap route: re-generate or fetch heatmap for an existing scan
"""
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from db.database import ScanHistory, get_db
from utils.heatmap import generate_gradcam_heatmap
from utils.model_loader import get_models

logger = logging.getLogger(__name__)
router = APIRouter()


def _to_base64(path: str) -> str | None:
    try:
        import base64, os
        with open(path, "rb") as f:
            data = base64.b64encode(f.read()).decode()
        ext = os.path.splitext(path)[1].lstrip(".") or "png"
        return f"data:image/{ext};base64,{data}"
    except Exception:
        return None


@router.get("/{scan_id}")
async def get_heatmap(scan_id: int, db: Session = Depends(get_db)):
    """
    Return heatmap for a scan as base64. Re-generates if not on disk.
    """
    import os

    scan = db.query(ScanHistory).filter(ScanHistory.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    # If heatmap already exists on disk, return it
    if scan.heatmap_path and os.path.exists(scan.heatmap_path):
        return {"success": True, "heatmap_base64": _to_base64(scan.heatmap_path)}

    # Re-generate if image still present
    if not scan.image_path or not os.path.exists(scan.image_path):
        raise HTTPException(status_code=404, detail="Original image not available for heatmap generation")

    models = get_models()
    model_key = scan.scan_type  # "eye" or "ear"
    model = models.get(model_key)
    if not model:
        raise HTTPException(status_code=503, detail=f"{model_key} model not loaded")

    heatmap_path = generate_gradcam_heatmap(model, scan.image_path)
    if not heatmap_path:
        raise HTTPException(status_code=500, detail="Heatmap generation failed")

    scan.heatmap_path = heatmap_path
    db.commit()

    return {"success": True, "heatmap_base64": _to_base64(heatmap_path)}
