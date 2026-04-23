"""Source service - business logic for data sources."""

import json
import uuid
from datetime import datetime
from typing import Optional

from app.database import get_connection
from app.models import SourceCreate, SourceUpdate


def _row_to_source(row) -> dict:
    d = dict(row)
    d["config"] = json.loads(d.get("config") or "{}")
    return d


def list_sources() -> list[dict]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM sources ORDER BY created_at DESC").fetchall()
    return [_row_to_source(r) for r in rows]


def get_source(source_id: str) -> Optional[dict]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM sources WHERE id = ?", (source_id,)).fetchone()
    return _row_to_source(row) if row else None


def create_source(input_data: SourceCreate) -> dict:
    conn = get_connection()
    source_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    conn.execute(
        "INSERT INTO sources (id, name, type, config, created_at) VALUES (?, ?, ?, ?, ?)",
        (source_id, input_data.name, input_data.type, json.dumps(input_data.config), now),
    )
    conn.commit()
    return get_source(source_id)


def update_source(source_id: str, input_data: SourceUpdate) -> Optional[dict]:
    existing = get_source(source_id)
    if not existing:
        return None

    conn = get_connection()
    fields = []
    params = []

    if input_data.name is not None:
        fields.append("name = ?")
        params.append(input_data.name)
    if input_data.type is not None:
        fields.append("type = ?")
        params.append(input_data.type)
    if input_data.config is not None:
        fields.append("config = ?")
        params.append(json.dumps(input_data.config))

    if not fields:
        return existing

    params.append(source_id)
    conn.execute(f"UPDATE sources SET {', '.join(fields)} WHERE id = ?", params)
    conn.commit()
    return get_source(source_id)


def delete_source(source_id: str) -> bool:
    conn = get_connection()
    cursor = conn.execute("DELETE FROM sources WHERE id = ?", (source_id,))
    conn.commit()
    return cursor.rowcount > 0


def list_logs(source_id: str) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM import_logs WHERE source_id = ? ORDER BY timestamp DESC",
        (source_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def create_log(source_id: str, records_imported: int, records_failed: int,
               status: str = "success", error_detail: str | None = None) -> dict:
    conn = get_connection()
    log_id = str(uuid.uuid4())
    conn.execute("""
        INSERT INTO import_logs (id, source_id, records_imported, records_failed, status, error_detail)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (log_id, source_id, records_imported, records_failed, status, error_detail))
    conn.commit()
    row = conn.execute("SELECT * FROM import_logs WHERE id = ?", (log_id,)).fetchone()
    return dict(row)
