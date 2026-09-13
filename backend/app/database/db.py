"""Small SQLite persistence layer for saved analyses."""

import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "truthcheck.sqlite3"


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with connect() as connection:
        connection.execute("""CREATE TABLE IF NOT EXISTS analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            prediction TEXT NOT NULL,
            confidence REAL NOT NULL,
            word_count INTEGER NOT NULL,
            result_json TEXT NOT NULL,
            timestamp TEXT NOT NULL
        )""")


def save_analysis(record: dict) -> dict:
    import json
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO analyses (title, prediction, confidence, word_count, result_json, timestamp) VALUES (?, ?, ?, ?, ?, ?)",
            (record["title"], record["prediction"], record["confidence"], record["word_count"], json.dumps(record), record["timestamp"]),
        )
        return {"id": cursor.lastrowid, **record}


def list_analyses() -> list[dict]:
    import json
    with connect() as connection:
        rows = connection.execute("SELECT id, result_json FROM analyses ORDER BY id DESC").fetchall()
    return [{"id": row["id"], **json.loads(row["result_json"])} for row in rows]


def delete_analysis(analysis_id: int) -> bool:
    with connect() as connection:
        cursor = connection.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        return cursor.rowcount > 0


def clear_analyses() -> None:
    with connect() as connection:
        connection.execute("DELETE FROM analyses")
