"""
SQLite database setup using SQLAlchemy
VisionHear - Updated with Telemedicine tables
"""
import os
from datetime import datetime

from sqlalchemy import (
    create_engine, Column, Integer, String, Float, Boolean,
    DateTime, Text, ForeignKey,
)
from sqlalchemy.orm import declarative_base, sessionmaker, relationship

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./visionhear.db")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ─── Models ──────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id               = Column(Integer, primary_key=True, index=True)
    name             = Column(String(100), nullable=False)
    email            = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password  = Column(String(255), nullable=False)
    role             = Column(String(20), default="patient")  # patient | doctor | guest
    created_at       = Column(DateTime, default=datetime.utcnow)
    is_active        = Column(Boolean, default=True)

    scans            = relationship("ScanHistory", back_populates="user")
    doctor_profile   = relationship("Doctor", back_populates="user", uselist=False)


class ScanHistory(Base):
    __tablename__ = "scan_history"

    id                  = Column(Integer, primary_key=True, index=True)
    user_id             = Column(Integer, ForeignKey("users.id"), nullable=True)
    scan_type           = Column(String(10), nullable=False)   # eye | ear
    scan_date           = Column(DateTime, default=datetime.utcnow)

    # Primary prediction
    primary_disease     = Column(String(100))
    confidence          = Column(Float)

    # JSON blob of all class probabilities
    all_predictions     = Column(Text)   # JSON string

    # Glaucoma severity (eye only)
    severity            = Column(String(50), nullable=True)
    severity_confidence = Column(Float, nullable=True)

    # Image paths
    image_path          = Column(String(500), nullable=True)
    heatmap_path        = Column(String(500), nullable=True)

    # Status & notes
    status              = Column(String(20), default="Pending")  # Pending | Reviewed | Verified
    notes               = Column(Text, nullable=True)
    doctor_comment      = Column(Text, nullable=True)

    user                = relationship("User", back_populates="scans")


# ─── NEW: Telemedicine Tables ─────────────────────────────────────────────────

class Doctor(Base):
    __tablename__ = "doctors"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    specialty    = Column(String(100), nullable=False)   # Ophthalmologist | ENT Specialist
    hospital     = Column(String(200), nullable=False)
    experience   = Column(String(50), nullable=False)    # e.g. "12 years"
    rating       = Column(Float, default=5.0)
    review_count = Column(Integer, default=0)
    is_available = Column(Boolean, default=True)
    created_at   = Column(DateTime, default=datetime.utcnow)

    user              = relationship("User", back_populates="doctor_profile")
    consultations     = relationship("ConsultationRequest", back_populates="doctor")


class ConsultationRequest(Base):
    __tablename__ = "consultation_requests"

    id                   = Column(Integer, primary_key=True, index=True)
    patient_id           = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id            = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    scan_id              = Column(Integer, ForeignKey("scan_history.id"), nullable=False)
    scan_type            = Column(String(10), nullable=False)   # eye | ear
    patient_message      = Column(Text, nullable=True)          # optional note from patient

    # Status flow: pending -> reviewed
    status               = Column(String(20), default="pending")  # pending | reviewed

    # Doctor response fields
    doctor_verdict       = Column(String(20), nullable=True)    # confirm | reject | inconclusive
    doctor_recommendation = Column(Text, nullable=True)
    doctor_notes         = Column(Text, nullable=True)

    created_at           = Column(DateTime, default=datetime.utcnow)
    reviewed_at          = Column(DateTime, nullable=True)

    # Relationships
    patient              = relationship("User", foreign_keys=[patient_id])
    doctor               = relationship("Doctor", back_populates="consultations")
    scan                 = relationship("ScanHistory")


# ─── Helpers ─────────────────────────────────────────────────────────────────

def init_db():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
