"""Shared text cleaning used by training and prediction."""

import re


def clean_text(value: str) -> str:
    """Normalize text without removing words that may carry useful signals."""
    text = str(value or "").lower()
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"[^\w\s.,!?%:'\"-]", " ", text)
    return text.strip()
