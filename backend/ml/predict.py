"""Prediction helpers shared by the FastAPI route."""

from __future__ import annotations

from functools import lru_cache
import json
import math
import os
from pathlib import Path

import joblib

try:
    from .preprocess import clean_text
except ImportError:
    from preprocess import clean_text

MODEL_PATH = Path(__file__).resolve().parent / "model" / "fake_news_pipeline.joblib"
METADATA_PATH = MODEL_PATH.with_name("model_metadata.json")


def get_confidence_threshold() -> float:
    return float(os.getenv("TRUSTCHECK_CONFIDENCE_THRESHOLD", "0.75"))


@lru_cache(maxsize=2)
def _load_cached_model(model_path_str: str, mtime_ns: int):
    return joblib.load(model_path_str)


def load_model():
    if not MODEL_PATH.exists():
        raise FileNotFoundError("The model has not been trained yet. Run python ml/train.py.")
    return _load_cached_model(str(MODEL_PATH), MODEL_PATH.stat().st_mtime_ns)


def predict(title: str, text: str) -> dict:
    pipeline = load_model()
    threshold = get_confidence_threshold()
    cleaned = clean_text(f"{title} {text}")
    prediction = int(pipeline.predict([cleaned])[0])
    classifier = pipeline.named_steps["classifier"]
    if hasattr(pipeline, "predict_proba"):
        probabilities = pipeline.predict_proba([cleaned])[0]
        class_index = int(probabilities.argmax())
        confidence = float(probabilities[class_index])
    else:
        decision = float(pipeline.decision_function([cleaned])[0])
        confidence = 1 / (1 + math.exp(-abs(decision)))
        class_index = list(pipeline.classes_).index(prediction)
    predicted_class = int(pipeline.classes_[class_index])
    display_status = ("LIKELY REAL" if predicted_class else "LIKELY FAKE") if confidence >= threshold else "UNCERTAIN"

    vectorizer = pipeline.named_steps["tfidf"]
    vector = vectorizer.transform([cleaned])
    if hasattr(classifier, "coef_"):
        weights = classifier.coef_[0] if predicted_class == 1 else -classifier.coef_[0]
    else:
        weights = classifier.feature_log_prob_[predicted_class] - classifier.feature_log_prob_[1 - predicted_class]
    ranked = sorted(zip(vectorizer.get_feature_names_out(), vector.toarray()[0], strict=False), key=lambda item: item[1], reverse=True)
    signals = [term for term, value in ranked if value > 0 and weights[vectorizer.vocabulary_[term]] > 0][:5]
    metadata = load_metadata()
    return {
        "prediction": "REAL" if predicted_class else "FAKE",
        "confidence": round(confidence, 4),
        "display_status": display_status,
        "word_count": len((title + " " + text).split()),
        "character_count": len(title + text),
        "important_signals": signals,
        "signals": signals,
        "model": metadata.get("model_name", classifier.__class__.__name__),
        "threshold": threshold,
    }


def load_metadata() -> dict:
    if not METADATA_PATH.exists():
        return {}
    return json.loads(METADATA_PATH.read_text(encoding="utf-8"))
