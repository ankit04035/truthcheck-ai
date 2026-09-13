"""FastAPI entry point for the TruthCheck AI backend."""

from datetime import datetime, timezone
import os
from pathlib import Path
import sys

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.db import clear_analyses, delete_analysis, init_db, list_analyses, save_analysis
from ml.predict import load_metadata, predict

app = FastAPI(title="TruthCheck AI API", version="1.0.0")
cors_origins = [origin.strip() for origin in os.getenv("TRUSTCHECK_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
MAX_TEXT_LENGTH = 20_000


class PredictionRequest(BaseModel):
    title: str = Field(default="", max_length=300)
    text: str = Field(min_length=20, max_length=MAX_TEXT_LENGTH)


class SaveRequest(BaseModel):
    title: str = Field(default="Untitled analysis", max_length=300)
    result: dict


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/predict")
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


@app.get("/api/history")
def history() -> list[dict]:
    try:
        return list_analyses()
    except Exception as error:
        raise HTTPException(status_code=500, detail="History is temporarily unavailable.") from error


@app.post("/api/history")
def save_history(request: SaveRequest) -> dict:
    result = request.result
    if result.get("prediction") not in {"REAL", "FAKE"} or not 0 <= result.get("confidence", -1) <= 1:
        raise HTTPException(status_code=422, detail="A valid prediction result is required before saving history.")
    record = {
        **result,
        "title": request.title,
        "word_count": int(result.get("word_count", 0)),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    try:
        return save_analysis(record)
    except Exception as error:
        raise HTTPException(status_code=500, detail="The result could not be saved.") from error


@app.delete("/api/history/{analysis_id}")
def remove_history(analysis_id: int) -> dict:
    try:
        if not delete_analysis(analysis_id):
            raise HTTPException(status_code=404, detail="That history item no longer exists.")
        return {"status": "deleted"}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail="History is temporarily unavailable.") from error


@app.delete("/api/history")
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
