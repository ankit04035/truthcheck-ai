"""Compare text classifiers, select by F1, and save the winning pipeline."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from preprocess import clean_text

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = ROOT / "data" / "demo_news.csv"
MODEL_DIR = ROOT / "ml" / "model"
MODEL_PATH = MODEL_DIR / "fake_news_pipeline.joblib"
METADATA_PATH = MODEL_DIR / "model_metadata.json"


def normalize_label(value: object) -> int:
    label = str(value).strip().lower()
    if label in {"1", "real", "true", "real news"}:
        return 1
    if label in {"0", "fake", "false", "fake news"}:
        return 0
    raise ValueError(f"Unsupported label '{value}'. Use 0/1, fake/real, or TRUE/FALSE.")


def train(dataset_path: Path, title_column: str, text_column: str, label_column: str) -> None:
    data = pd.read_csv(dataset_path)
    required = {title_column, text_column, label_column}
    missing = required.difference(data.columns)
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(sorted(missing))}")
    data = data.dropna(subset=[text_column, label_column]).copy()
    data["combined_text"] = (data[title_column].fillna("") + " " + data[text_column].fillna("")).map(clean_text)
    data["target"] = data[label_column].map(normalize_label)
    if data["target"].nunique() < 2:
        raise ValueError("The dataset must contain both real and fake examples.")

    x_train, x_test, y_train, y_test = train_test_split(
        data["combined_text"], data["target"], test_size=0.25, random_state=42, stratify=data["target"]
    )
    models = {
        "Logistic Regression": LogisticRegression(solver="liblinear", max_iter=1000, class_weight="balanced"),
        "Multinomial Naive Bayes": MultinomialNB(),
        "Linear SVM": LinearSVC(class_weight="balanced", random_state=42),
    }
    evaluations = {}
    pipelines = {}
    for model_name, classifier in models.items():
        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=5000, sublinear_tf=True)),
            ("classifier", classifier),
        ])
        pipeline.fit(x_train, y_train)
        predictions = pipeline.predict(x_test)
        report = classification_report(y_test, predictions, labels=[0, 1], output_dict=True, zero_division=0)
        evaluations[model_name] = {
            "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
            "precision": round(float(precision_score(y_test, predictions, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, predictions, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, predictions, zero_division=0)), 4),
            "confusion_matrix": confusion_matrix(y_test, predictions, labels=[0, 1]).tolist(),
            "classification_report": report,
        }
        pipelines[model_name] = pipeline

    selected_model = max(evaluations, key=lambda name: evaluations[name]["f1_score"])
    selected_metrics = evaluations[selected_model]
    metadata = {
        "model_name": selected_model,
        "training_timestamp": datetime.now(timezone.utc).isoformat(),
        "dataset": dataset_path.name,
        "dataset_size": int(len(data)),
        "training_size": int(len(x_train)),
        "testing_size": int(len(x_test)),
        **selected_metrics,
        "class_distribution": {str(label): int(count) for label, count in data["target"].value_counts().sort_index().items()},
        "evaluations": evaluations,
    }
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipelines[selected_model], MODEL_PATH)
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print("MODEL COMPARISON")
    print("MODEL | ACCURACY | PRECISION | RECALL | F1")
    for model_name, result in evaluations.items():
        print(f"{model_name} | {result['accuracy']:.4f} | {result['precision']:.4f} | {result['recall']:.4f} | {result['f1_score']:.4f}")
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train the TruthCheck demo or a compatible CSV dataset.")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--title-column", default="title")
    parser.add_argument("--text-column", default="text")
    parser.add_argument("--label-column", default="label")
    args = parser.parse_args()
    train(args.dataset, args.title_column, args.text_column, args.label_column)
