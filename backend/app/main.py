"""FastAPI entry point for the TruthCheck AI backend."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import sys
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.db import check_db_health, clear_analyses, delete_analysis, init_db, list_analyses, save_analysis
from ml.predict import MODEL_PATH, get_confidence_threshold, load_metadata, predict

DEFAULT_CORS_ORIGINS = (
    "https://truthcheck-ai-two.vercel.app,"
    "http://localhost:5173,"
    "http://127.0.0.1:5173"
)
MAX_TEXT_LENGTH = 20_000


def parse_cors_origins() -> list[str]:
    raw = os.getenv("TRUSTCHECK_CORS_ORIGINS") or os.getenv("CORS_ORIGINS") or DEFAULT_CORS_ORIGINS
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return origins or ["https://truthcheck-ai-two.vercel.app"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="TruthCheck AI API", version="1.0.0", lifespan=lifespan)

cors_origins = parse_cors_origins()
cors_origin_regex = os.getenv("TRUSTCHECK_CORS_ORIGIN_REGEX", "").strip() or None
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials="*" not in cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictionRequest(BaseModel):
    title: str = Field(default="", max_length=300)
    text: str = Field(min_length=20, max_length=MAX_TEXT_LENGTH)


class PredictionResponse(BaseModel):
    prediction: Literal["REAL", "FAKE"]
    confidence: float = Field(ge=0.0, le=1.0)
    display_status: Literal["LIKELY REAL", "LIKELY FAKE", "UNCERTAIN"]
    word_count: int = Field(ge=0)
    character_count: int = Field(default=0, ge=0)
    important_signals: list[str] = Field(default_factory=list)
    signals: list[str] = Field(default_factory=list)
    model: str = "Unknown"
    threshold: float = 0.75
    timestamp: str


class SaveRequest(BaseModel):
    title: str = Field(default="Untitled analysis", max_length=300)
    result: dict


class HistoryItem(PredictionResponse):
    id: int
    title: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    model_loaded: bool
    model_name: str | None = None
    database: Literal["ok", "error"]


class StatusResponse(BaseModel):
    status: str


@app.get("/")
def root() -> dict:
    return {
        "service": "TruthCheck AI API",
        "status": "ok",
        "health": "/health",
        "api_health": "/api/health",
        "docs": "/docs",
    }


@app.get("/health", response_model=HealthResponse)
@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    model_exists = MODEL_PATH.exists()
    metadata = load_metadata() if model_exists else {}
    db_ok = check_db_health()
    return HealthResponse(
        status="ok" if model_exists and db_ok else "degraded",
        service="truthcheck-ai-api",
        model_loaded=model_exists,
        model_name=metadata.get("model_name"),
        database="ok" if db_ok else "error",
    )


@app.post("/api/predict", response_model=PredictionResponse)
def make_prediction(request: PredictionRequest) -> dict:
    if len(request.text.strip()) < 20:
        raise HTTPException(status_code=422, detail="Please enter a longer article so the model has enough information to analyze.")
    try:
        result = predict(request.title, request.text)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=500, detail="The model could not analyze this text. Please try again.") from error
    return {**result, "timestamp": datetime.now(timezone.utc).isoformat()}


@app.get("/api/history", response_model=list[HistoryItem])
def history() -> list[dict]:
    try:
        return list_analyses()
    except Exception as error:
        raise HTTPException(status_code=500, detail="History is temporarily unavailable.") from error


@app.post("/api/history", response_model=HistoryItem)
def save_history(request: SaveRequest) -> dict:
    result = request.result
    prediction = result.get("prediction")
    confidence = result.get("confidence", -1)
    if prediction not in {"REAL", "FAKE"} or not isinstance(confidence, (int, float)) or not 0 <= confidence <= 1:
        raise HTTPException(status_code=422, detail="A valid prediction result is required before saving history.")
    threshold = float(result.get("threshold", get_confidence_threshold()))
    display_status = result.get("display_status") or (
        ("LIKELY REAL" if prediction == "REAL" else "LIKELY FAKE") if confidence >= threshold else "UNCERTAIN"
    )
    signals = list(result.get("important_signals") or result.get("signals") or [])
    record = {
        **result,
        "title": request.title or "Untitled analysis",
        "prediction": prediction,
        "confidence": float(confidence),
        "display_status": display_status,
        "word_count": int(result.get("word_count", 0)),
        "character_count": int(result.get("character_count", 0)),
        "important_signals": signals,
        "signals": signals,
        "model": str(result.get("model") or "Unknown"),
        "threshold": threshold,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    try:
        return save_analysis(record)
    except Exception as error:
        raise HTTPException(status_code=500, detail="The result could not be saved.") from error


@app.delete("/api/history/{analysis_id}", response_model=StatusResponse)
def remove_history(analysis_id: int) -> dict:
    try:
        if not delete_analysis(analysis_id):
            raise HTTPException(status_code=404, detail="That history item no longer exists.")
        return {"status": "deleted"}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail="History is temporarily unavailable.") from error


@app.delete("/api/history", response_model=StatusResponse)
def remove_all_history() -> dict:
    try:
        clear_analyses()
        return {"status": "cleared"}
    except Exception as error:
        raise HTTPException(status_code=500, detail="History could not be cleared.") from error


@app.get("/api/model-info")
def model_info() -> dict:
    metadata = load_metadata()
    if not metadata:
        raise HTTPException(status_code=503, detail="Model metadata is unavailable. Run python ml/train.py first.")
    return metadata


@app.get("/api/metrics")
def metrics() -> dict:
    """Backward-compatible alias for older frontend clients."""
    return model_info()
