"""Integration tests for the TruthCheck AI FastAPI backend."""

from __future__ import annotations

import os
from pathlib import Path
import sys
import tempfile
import unittest

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.db import init_db
from app.main import app


class TruthCheckApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.prev_db_path = os.environ.get("TRUSTCHECK_DB_PATH")
        os.environ["TRUSTCHECK_DB_PATH"] = str(Path(self.temp_dir.name) / "test.sqlite3")
        init_db()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        if self.prev_db_path is None:
            os.environ.pop("TRUSTCHECK_DB_PATH", None)
        else:
            os.environ["TRUSTCHECK_DB_PATH"] = self.prev_db_path
        self.temp_dir.cleanup()

    def test_health_endpoints(self) -> None:
        for path in ("/health", "/api/health"):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            payload = response.json()
            self.assertEqual(payload["status"], "ok")
            self.assertTrue(payload["model_loaded"])
            self.assertEqual(payload["database"], "ok")

    def test_cors_allows_vercel_and_local_origins(self) -> None:
        for origin in (
            "https://truthcheck-ai-two.vercel.app",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ):
            response = self.client.options(
                "/api/predict",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type",
                },
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers.get("access-control-allow-origin"), origin)

    def test_model_info_and_metrics_alias(self) -> None:
        info = self.client.get("/api/model-info")
        metrics = self.client.get("/api/metrics")
        self.assertEqual(info.status_code, 200)
        self.assertEqual(metrics.status_code, 200)
        self.assertEqual(info.json()["model_name"], metrics.json()["model_name"])
        self.assertIn("confusion_matrix", info.json())

    def test_predict_and_history_roundtrip(self) -> None:
        predict_response = self.client.post(
            "/api/predict",
            json={
                "title": "Community group reviews proposed transit changes",
                "text": (
                    "A community group is reviewing proposed transit changes, asking residents "
                    "to attend a forum and submit comments before the deadline. The proposal "
                    "and meeting schedule are published on the city website."
                ),
            },
        )
        self.assertEqual(predict_response.status_code, 200)
        prediction = predict_response.json()
        self.assertIn(prediction["prediction"], {"REAL", "FAKE"})
        self.assertIn(prediction["display_status"], {"LIKELY REAL", "LIKELY FAKE", "UNCERTAIN"})
        self.assertGreaterEqual(prediction["confidence"], 0.0)
        self.assertLessEqual(prediction["confidence"], 1.0)
        self.assertIn("important_signals", prediction)
        self.assertIn("character_count", prediction)
        self.assertIn("timestamp", prediction)

        save_response = self.client.post(
            "/api/history",
            json={"title": "Transit review", "result": prediction},
        )
        self.assertEqual(save_response.status_code, 200)
        saved = save_response.json()
        self.assertEqual(saved["title"], "Transit review")

        list_response = self.client.get("/api/history")
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.json()), 1)

        delete_response = self.client.delete(f"/api/history/{saved['id']}")
        self.assertEqual(delete_response.status_code, 200)
        self.assertEqual(self.client.get("/api/history").json(), [])


if __name__ == "__main__":
    unittest.main()
