"""
VisionHear FastAPI Backend
Main application entry point
"""
import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from db.database import init_db
from utils.model_loader import load_all_models
from routes import auth, eye, ear, history, heatmap, telemedicine  # ← telemedicine added

# ─── Logging ─────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ─── Lifespan ────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting VisionHear backend…")
    init_db()
    logger.info("Database initialized")
    load_all_models()
    logger.info("AI models loaded")
    os.makedirs("uploads", exist_ok=True)
    os.makedirs("heatmaps", exist_ok=True)
    yield
    logger.info("Shutting down…")

# ─── App ─────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="VisionHear API",
    version="2.0.0",
    description="Eye & Ear Medical Imaging Diagnostics API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("heatmaps", exist_ok=True)
os.makedirs("uploads", exist_ok=True)

# Static file serving for generated heatmap images
app.mount("/heatmaps", StaticFiles(directory="heatmaps"), name="heatmaps")

# ─── Routers ─────────────────────────────────────────────────────────────────
app.include_router(auth.router,          prefix="/api/auth",   tags=["Auth"])
app.include_router(eye.router,           prefix="/api/eye",    tags=["Eye Module"])
app.include_router(ear.router,           prefix="/api/ear",    tags=["Ear Module"])
app.include_router(history.router,       prefix="/api/history",tags=["History"])
app.include_router(heatmap.router,       prefix="/api/heatmap",tags=["Heatmap"])
app.include_router(telemedicine.router,  prefix="/api/tele",   tags=["Telemedicine"])  # ← NEW

@app.get("/")
async def root():
    return {"status": "ok", "service": "VisionHear API", "version": "2.0.0"}

@app.get("/health")
async def health():
    from utils.model_loader import get_models
    models = get_models()
    return {
        "status": "healthy",
        "models_loaded": {k: v is not None for k, v in models.items()},
    }
