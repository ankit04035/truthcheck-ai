"""Small SQLite persistence layer for saved analyses."""

from contextlib import contextmanager
import json
import os
from pathlib import Path
import sqlite3

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "truthcheck.sqlite3"


def get_db_path() -> Path:
    configured = os.getenv("TRUSTCHECK_DB_PATH", "").strip()
    return Path(configured) if configured else DEFAULT_DB_PATH


@contextmanager
def db_connection():
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(db_path)
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def init_db() -> None:
    with db_connection() as connection:
        connection.execute("""CREATE TABLE IF NOT EXISTS analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            prediction TEXT NOT NULL,
            confidence REAL NOT NULL,
            word_count INTEGER NOT NULL,
            result_json TEXT NOT NULL,
            timestamp TEXT NOT NULL
        )""")


def check_db_health() -> bool:
    try:
        with db_connection() as connection:
            connection.execute("SELECT 1").fetchone()
        return True
    except sqlite3.Error:
        return False


def save_analysis(record: dict) -> dict:
    with db_connection() as connection:
        cursor = connection.execute(
            "INSERT INTO analyses (title, prediction, confidence, word_count, result_json, timestamp) VALUES (?, ?, ?, ?, ?, ?)",
            (record["title"], record["prediction"], record["confidence"], record["word_count"], json.dumps(record), record["timestamp"]),
        )
        return {"id": cursor.lastrowid, **record}


def list_analyses() -> list[dict]:
    with db_connection() as connection:
        rows = connection.execute("SELECT id, result_json FROM analyses ORDER BY id DESC").fetchall()
    return [{"id": row["id"], **json.loads(row["result_json"])} for row in rows]


def delete_analysis(analysis_id: int) -> bool:
    with db_connection() as connection:
        cursor = connection.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        return cursor.rowcount > 0


def clear_analyses() -> None:
    with db_connection() as connection:
        connection.execute("DELETE FROM analyses")
