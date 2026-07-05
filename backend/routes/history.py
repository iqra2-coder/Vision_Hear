"""
History routes: fetch per-user scan history, update status/comment
"""
import json
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from db.database import ScanHistory, get_db

logger = logging.getLogger(__name__)
router = APIRouter()


def _format_scan(scan: ScanHistory) -> dict:
    try:
        all_preds = json.loads(scan.all_predictions) if scan.all_predictions else {}
    except Exception:
        all_preds = {}

    return {
        "id": scan.id,
        "scan_type": scan.scan_type,
        "scan_date": scan.scan_date.isoformat() if scan.scan_date else None,
        "primary_disease": scan.primary_disease,
        "confidence": scan.confidence,
        "all_predictions": all_preds,
        "severity": scan.severity,
        "severity_confidence": scan.severity_confidence,
        "status": scan.status,
        "notes": scan.notes,
        "doctor_comment": scan.doctor_comment,
        "has_heatmap": scan.heatmap_path is not None,
        "heatmap_url": f"/heatmaps/{scan.heatmap_path.split('/')[-1]}" if scan.heatmap_path else None,
    }


@router.get("/")
async def get_history(
    user_id: int | None = None,
    scan_type: str | None = None,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Return scan history, optionally filtered by user_id and scan_type."""
    query = db.query(ScanHistory).order_by(ScanHistory.scan_date.desc())

    if user_id is not None:
        query = query.filter(ScanHistory.user_id == user_id)

    if scan_type and scan_type in ("eye", "ear"):
        query = query.filter(ScanHistory.scan_type == scan_type)

    scans = query.limit(limit).all()
    return {"success": True, "count": len(scans), "history": [_format_scan(s) for s in scans]}


@router.get("/{scan_id}")
async def get_scan(scan_id: int, db: Session = Depends(get_db)):
    scan = db.query(ScanHistory).filter(ScanHistory.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return {"success": True, "scan": _format_scan(scan)}


class UpdateScanRequest(BaseModel):
    status: str | None = None
    notes: str | None = None
    doctor_comment: str | None = None


@router.patch("/{scan_id}")
async def update_scan(scan_id: int, req: UpdateScanRequest, db: Session = Depends(get_db)):
    scan = db.query(ScanHistory).filter(ScanHistory.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    if req.status:
        scan.status = req.status
    if req.notes is not None:
        scan.notes = req.notes
    if req.doctor_comment is not None:
        scan.doctor_comment = req.doctor_comment

    db.commit()
    db.refresh(scan)
    return {"success": True, "scan": _format_scan(scan)}


@router.delete("/{scan_id}")
async def delete_scan(scan_id: int, db: Session = Depends(get_db)):
    scan = db.query(ScanHistory).filter(ScanHistory.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    db.delete(scan)
    db.commit()
    return {"success": True, "message": "Scan deleted"}
