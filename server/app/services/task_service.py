"""Task service - business logic for tasks."""

import json
import uuid
from datetime import datetime
from typing import Optional

from app.database import get_connection
from app.models import TaskCreate, TaskUpdate


def _json_dumps(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _row_to_task(row) -> dict:
    d = dict(row)
    d["contributors"] = json.loads(d.get("contributors") or "[]")
    d["tags"] = json.loads(d.get("tags") or "[]")
    d["ext_data"] = json.loads(d.get("ext_data") or "{}")
    return d


def _task_has_person(task: dict, person_id: str) -> bool:
    if task.get("assignee_id") == person_id:
        return True
    return any(item.get("person_id") == person_id for item in task.get("contributors") or [])


def _primary_investment_ratio(task: TaskCreate | TaskUpdate) -> float | None:
    contributors = getattr(task, "contributors", None) or []
    assignee_id = getattr(task, "assignee_id", None)
    if assignee_id:
        for item in contributors:
            if item.person_id == assignee_id:
                return item.investment_ratio
    if contributors:
        return contributors[0].investment_ratio
    return getattr(task, "investment_ratio", None)


def list_tasks(
    source_id: Optional[str] = None,
    category: Optional[str] = None,
    assignee_id: Optional[str] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    difficulty: Optional[str] = None,
    target_version: Optional[str] = None,
    needs_pm_help: Optional[str] = None,
    delivery_date_from: Optional[str] = None,
    delivery_date_to: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    conn = get_connection()
    clauses = []
    params = []

    if source_id:
        clauses.append("source_id = ?")
        params.append(source_id)
    if category:
        clauses.append("category = ?")
        params.append(category)
    if status:
        clauses.append("status = ?")
        params.append(status)
    if priority:
        clauses.append("priority = ?")
        params.append(priority)
    if difficulty:
        clauses.append("difficulty = ?")
        params.append(difficulty)
    if target_version:
        clauses.append("target_version = ?")
        params.append(target_version)
    if needs_pm_help:
        clauses.append("needs_pm_help = ?")
        params.append(needs_pm_help)
    if delivery_date_from:
        clauses.append("delivery_date >= ?")
        params.append(delivery_date_from)
    if delivery_date_to:
        clauses.append("delivery_date <= ?")
        params.append(delivery_date_to)
    if search:
        clauses.append("(title LIKE ? OR description LIKE ?)")
        params.extend([f"%{search}%", f"%{search}%"])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(f"SELECT * FROM tasks {where} ORDER BY updated_at DESC", params).fetchall()
    tasks = [_row_to_task(r) for r in rows]
    if assignee_id:
        tasks = [task for task in tasks if _task_has_person(task, assignee_id)]
    return tasks


def get_task(task_id: str) -> Optional[dict]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return _row_to_task(row) if row else None


def create_task(input_data: TaskCreate) -> dict:
    conn = get_connection()
    task_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    conn.execute("""
        INSERT INTO tasks (id, title, description, source_id, source_original_id, category,
            workload_estimate, delivery_date, actual_delivery_date, progress, status, priority,
            difficulty, difficulty_note, target_version, next_step, needs_pm_help, help_target,
            help_request, assignee_id, investment_ratio, contributors, tags, ext_data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        task_id, input_data.title, input_data.description,
        input_data.source_id, input_data.source_original_id, input_data.category,
        input_data.workload_estimate, input_data.delivery_date, input_data.actual_delivery_date,
        input_data.progress, input_data.status, input_data.priority,
        input_data.difficulty, input_data.difficulty_note, input_data.target_version,
        input_data.next_step, input_data.needs_pm_help, input_data.help_target,
        input_data.help_request, input_data.assignee_id,
        _primary_investment_ratio(input_data),
        _json_dumps([item.model_dump() for item in input_data.contributors]),
        _json_dumps(input_data.tags),
        _json_dumps(input_data.ext_data), now, now,
    ))
    conn.commit()
    return get_task(task_id)


def update_task(task_id: str, input_data: TaskUpdate) -> Optional[dict]:
    existing = get_task(task_id)
    if not existing:
        return None

    conn = get_connection()
    fields = []
    params = []

    simple_fields = [
        "title", "description", "source_id", "source_original_id", "category",
        "workload_estimate", "delivery_date", "actual_delivery_date", "progress",
        "status", "priority", "difficulty", "difficulty_note", "target_version",
        "next_step", "needs_pm_help", "help_target", "help_request",
        "assignee_id", "investment_ratio",
    ]
    for f in simple_fields:
        val = getattr(input_data, f)
        if val is not None:
            fields.append(f"{f} = ?")
            params.append(val)

    if input_data.tags is not None:
        fields.append("tags = ?")
        params.append(_json_dumps(input_data.tags))
    if input_data.contributors is not None:
        fields.append("contributors = ?")
        params.append(_json_dumps([item.model_dump() for item in input_data.contributors]))
        fields.append("investment_ratio = ?")
        params.append(_primary_investment_ratio(input_data))
    if input_data.ext_data is not None:
        fields.append("ext_data = ?")
        params.append(_json_dumps(input_data.ext_data))

    if not fields:
        return existing

    fields.append("updated_at = datetime('now')")
    params.append(task_id)
    conn.execute(f"UPDATE tasks SET {', '.join(fields)} WHERE id = ?", params)
    conn.commit()
    return get_task(task_id)


def delete_task(task_id: str) -> bool:
    conn = get_connection()
    cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    conn.commit()
    return cursor.rowcount > 0
