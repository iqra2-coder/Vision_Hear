"""
Telemedicine routes — VisionHear
Handles doctor listing, consultation requests, and doctor reviews.
NO mock data. All real DB operations.
"""
import json
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

from db.database import (
    get_db, User, Doctor, ConsultationRequest, ScanHistory
)
from utils.auth_utils import decode_token

logger = logging.getLogger(__name__)
router = APIRouter()


# ─── Auth helpers ─────────────────────────────────────────────────────────────

def get_current_user(authorization: str = Header(...), db: Session = Depends(get_db)) -> User:
    """Extract user from Bearer token. Raises 401 if invalid."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    token = authorization.split(" ", 1)[1]
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user_id = payload.get("sub")
    if user_id == "guest" or not user_id:
        raise HTTPException(status_code=401, detail="Guest access not allowed here")
    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_doctor(user: User = Depends(get_current_user)) -> User:
    """Only allow users with role='doctor'."""
    if user.role != "doctor":
        raise HTTPException(status_code=403, detail="Doctor access required")
    return user


def require_patient(user: User = Depends(get_current_user)) -> User:
    """Only allow users with role='patient'."""
    if user.role not in ("patient", "doctor"):  # doctors can also view
        raise HTTPException(status_code=403, detail="Patient access required")
    return user


# ─── Schemas ──────────────────────────────────────────────────────────────────

class SendReportRequest(BaseModel):
    doctor_id: int
    scan_id: int
    scan_type: str          # 'eye' | 'ear'
    message: Optional[str] = None


class SubmitReviewRequest(BaseModel):
    verdict: str            # 'confirm' | 'reject' | 'inconclusive'
    recommendation: str
    notes: Optional[str] = None


# ─── Serializers ──────────────────────────────────────────────────────────────

def _format_doctor(doctor: Doctor) -> dict:
    return {
        "id": doctor.id,
        "user_id": doctor.user_id,
        "name": doctor.user.name,
        "specialty": doctor.specialty,
        "hospital": doctor.hospital,
        "experience": doctor.experience,
        "rating": doctor.rating,
        "review_count": doctor.review_count,
        "is_available": doctor.is_available,
        # Icon hint for frontend
        "icon": "eye-outline" if "Ophthal" in doctor.specialty else "ear-hearing",
        "color_type": "teal" if "Ophthal" in doctor.specialty else "amber",
    }


def _format_consultation(req: ConsultationRequest, include_scan: bool = True) -> dict:
    scan = req.scan
    scan_data = None
    if include_scan and scan:
        try:
            all_preds = json.loads(scan.all_predictions) if scan.all_predictions else {}
        except Exception:
            all_preds = {}
        scan_data = {
            "id": scan.id,
            "scan_type": scan.scan_type,
            "scan_date": scan.scan_date.isoformat() if scan.scan_date else None,
            "primary_disease": scan.primary_disease,
            "confidence": scan.confidence,
            "all_predictions": all_preds,
            "severity": scan.severity,
            "severity_confidence": scan.severity_confidence,
            "heatmap_url": (
                f"/heatmaps/{scan.heatmap_path.split('/')[-1]}"
                if scan.heatmap_path else None
            ),
        }

    return {
        "id": req.id,
        "scan_id": req.scan_id,
        "scan_type": req.scan_type,
        "patient_message": req.patient_message,
        "status": req.status,
        "doctor_verdict": req.doctor_verdict,
        "doctor_recommendation": req.doctor_recommendation,
        "doctor_notes": req.doctor_notes,
        "created_at": req.created_at.isoformat() if req.created_at else None,
        "reviewed_at": req.reviewed_at.isoformat() if req.reviewed_at else None,
        # Patient info (for doctor view)
        "patient": {
            "id": req.patient.id,
            "name": req.patient.name,
        } if req.patient else None,
        # Doctor info (for patient view)
        "doctor": {
            "id": req.doctor.id,
            "name": req.doctor.user.name,
            "specialty": req.doctor.specialty,
        } if req.doctor else None,
        "scan": scan_data,
    }


# ─── PATIENT ENDPOINTS ────────────────────────────────────────────────────────

@router.get("/doctors")
async def list_doctors(db: Session = Depends(get_db)):
    """
    Public endpoint — patient sees all registered doctors.
    No auth required so even logged-out users can browse.
    """
    doctors = db.query(Doctor).join(User).filter(User.is_active == True).all()
    return {
        "success": True,
        "count": len(doctors),
        "doctors": [_format_doctor(d) for d in doctors],
    }


@router.post("/consult")
async def send_report(
    req: SendReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Patient sends a scan report to a doctor.
    Validates: doctor exists, scan belongs to patient, no duplicate pending request.
    """
    # Validate doctor
    doctor = db.query(Doctor).filter(Doctor.id == req.doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    # Validate scan belongs to this patient
    scan = db.query(ScanHistory).filter(
        ScanHistory.id == req.scan_id,
        ScanHistory.user_id == current_user.id
    ).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found or does not belong to you")

    # Prevent duplicate pending requests for same scan+doctor
    existing = db.query(ConsultationRequest).filter(
        ConsultationRequest.scan_id == req.scan_id,
        ConsultationRequest.doctor_id == req.doctor_id,
        ConsultationRequest.status == "pending",
    ).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="A pending request for this scan already exists with this doctor"
        )

    # Create consultation request
    consultation = ConsultationRequest(
        patient_id=current_user.id,
        doctor_id=req.doctor_id,
        scan_id=req.scan_id,
        scan_type=req.scan_type,
        patient_message=req.message,
        status="pending",
    )
    db.add(consultation)
    db.commit()
    db.refresh(consultation)

    logger.info(
        f"Consultation request created: patient={current_user.id} "
        f"doctor={req.doctor_id} scan={req.scan_id}"
    )

    return {
        "success": True,
        "message": f"Report sent to {doctor.user.name}. You will be notified once reviewed.",
        "consultation": _format_consultation(consultation, include_scan=False),
    }


@router.get("/my-requests")
async def get_my_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Patient sees all their sent consultation requests with status.
    """
    requests = (
        db.query(ConsultationRequest)
        .filter(ConsultationRequest.patient_id == current_user.id)
        .order_by(ConsultationRequest.created_at.desc())
        .all()
    )

    pending_count = sum(1 for r in requests if r.status == "pending")
    reviewed_count = sum(1 for r in requests if r.status == "reviewed")

    return {
        "success": True,
        "total": len(requests),
        "pending_count": pending_count,
        "reviewed_count": reviewed_count,
        "requests": [_format_consultation(r) for r in requests],
    }


# ─── DOCTOR ENDPOINTS ─────────────────────────────────────────────────────────

@router.get("/pending-reports")
async def get_pending_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    """
    Doctor sees all PENDING consultation requests assigned to them.
    """
    # Get doctor profile
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    pending = (
        db.query(ConsultationRequest)
        .filter(
            ConsultationRequest.doctor_id == doctor.id,
            ConsultationRequest.status == "pending",
        )
        .order_by(ConsultationRequest.created_at.desc())
        .all()
    )

    return {
        "success": True,
        "count": len(pending),
        "reports": [_format_consultation(r) for r in pending],
    }


@router.get("/reviewed-reports")
async def get_reviewed_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    """
    Doctor sees all REVIEWED consultation requests they have responded to.
    """
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    reviewed = (
        db.query(ConsultationRequest)
        .filter(
            ConsultationRequest.doctor_id == doctor.id,
            ConsultationRequest.status == "reviewed",
        )
        .order_by(ConsultationRequest.reviewed_at.desc())
        .all()
    )

    return {
        "success": True,
        "count": len(reviewed),
        "reports": [_format_consultation(r) for r in reviewed],
    }


@router.post("/review/{request_id}")
async def submit_review(
    request_id: int,
    req: SubmitReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    """
    Doctor submits review for a consultation request.
    Status changes from 'pending' -> 'reviewed'.
    Also updates ScanHistory.doctor_comment and ScanHistory.status.
    """
    # Validate verdict
    if req.verdict not in ("confirm", "reject", "inconclusive"):
        raise HTTPException(status_code=400, detail="verdict must be: confirm | reject | inconclusive")

    if not req.recommendation.strip():
        raise HTTPException(status_code=400, detail="Recommendation cannot be empty")

    # Get doctor profile
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    # Get consultation — must belong to this doctor
    consultation = db.query(ConsultationRequest).filter(
        ConsultationRequest.id == request_id,
        ConsultationRequest.doctor_id == doctor.id,
    ).first()
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation request not found")

    if consultation.status == "reviewed":
        raise HTTPException(status_code=409, detail="This report has already been reviewed")

    # Update consultation
    consultation.status = "reviewed"
    consultation.doctor_verdict = req.verdict
    consultation.doctor_recommendation = req.recommendation.strip()
    consultation.doctor_notes = req.notes.strip() if req.notes else None
    consultation.reviewed_at = datetime.utcnow()

    # Also update the linked ScanHistory for patient's history view
    scan = db.query(ScanHistory).filter(ScanHistory.id == consultation.scan_id).first()
    if scan:
        scan.status = "Reviewed"
        scan.doctor_comment = req.recommendation.strip()

    db.commit()
    db.refresh(consultation)

    logger.info(
        f"Review submitted: doctor={current_user.id} "
        f"request={request_id} verdict={req.verdict}"
    )

    return {
        "success": True,
        "message": f"Review submitted for {consultation.patient.name}",
        "consultation": _format_consultation(consultation),
    }


@router.get("/doctor-stats")
async def get_doctor_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    """Doctor dashboard stats."""
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    all_requests = db.query(ConsultationRequest).filter(
        ConsultationRequest.doctor_id == doctor.id
    ).all()

    return {
        "success": True,
        "stats": {
            "pending": sum(1 for r in all_requests if r.status == "pending"),
            "reviewed": sum(1 for r in all_requests if r.status == "reviewed"),
            "total": len(all_requests),
        },
    }


# ─── SEED ENDPOINT (run once to create doctor accounts) ──────────────────────

@router.post("/seed-doctors")
async def seed_doctors(db: Session = Depends(get_db)):
    """
    Creates 4 default doctor accounts in DB.
    Call this ONCE from Postman/browser after starting the server.
    DELETE or DISABLE this endpoint after seeding.
    """
    from utils.auth_utils import hash_password

    doctors_data = [
        {
            "name": "Dr. Ayesha Malik",
            "email": "ayesha.malik@visionhear.com",
            "password": "doctor123",
            "specialty": "Ophthalmologist",
            "hospital": "Shaukat Khanum Hospital",
            "experience": "12 years",
            "rating": 4.9,
            "review_count": 128,
        },
        {
            "name": "Dr. Usman Tariq",
            "email": "usman.tariq@visionhear.com",
            "password": "doctor123",
            "specialty": "ENT Specialist",
            "hospital": "Services Hospital Lahore",
            "experience": "9 years",
            "rating": 4.7,
            "review_count": 94,
        },
        {
            "name": "Dr. Sana Riaz",
            "email": "sana.riaz@visionhear.com",
            "password": "doctor123",
            "specialty": "Ophthalmologist",
            "hospital": "Mayo Hospital",
            "experience": "7 years",
            "rating": 4.8,
            "review_count": 76,
        },
        {
            "name": "Dr. Bilal Ahmed",
            "email": "bilal.ahmed@visionhear.com",
            "password": "doctor123",
            "specialty": "ENT Specialist",
            "hospital": "Jinnah Hospital",
            "experience": "11 years",
            "rating": 4.6,
            "review_count": 61,
        },
    ]

    created = []
    skipped = []

    for d in doctors_data:
        existing_user = db.query(User).filter(User.email == d["email"]).first()
        if existing_user:
            skipped.append(d["email"])
            continue

        user = User(
            name=d["name"],
            email=d["email"],
            hashed_password=hash_password(d["password"]),
            role="doctor",
        )
        db.add(user)
        db.flush()  # get user.id before committing

        doctor = Doctor(
            user_id=user.id,
            specialty=d["specialty"],
            hospital=d["hospital"],
            experience=d["experience"],
            rating=d["rating"],
            review_count=d["review_count"],
            is_available=True,
        )
        db.add(doctor)
        created.append(d["email"])

    db.commit()

    return {
        "success": True,
        "created": created,
        "skipped_already_exist": skipped,
        "note": "All doctor passwords are 'doctor123'. Change in production.",
    }
