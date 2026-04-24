"""Person service - business logic for persons."""

import json
import uuid
from datetime import datetime
from typing import Optional

from app.database import get_connection
from app.models import PersonCreate, PersonUpdate
from app.services.task_service import _row_to_task


def _row_to_person(row) -> dict:
    d = dict(row)
    d["ext_data"] = json.loads(d.get("ext_data") or "{}")
    return d


def list_persons() -> list[dict]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM persons ORDER BY name").fetchall()
    return [_row_to_person(r) for r in rows]


def get_person(person_id: str) -> Optional[dict]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM persons WHERE id = ?", (person_id,)).fetchone()
    return _row_to_person(row) if row else None


def get_person_by_name(name: str) -> Optional[dict]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM persons WHERE name = ?", (name,)).fetchone()
    return _row_to_person(row) if row else None


def create_person(input_data: PersonCreate) -> dict:
    conn = get_connection()
    person_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    conn.execute("""
        INSERT INTO persons (id, name, role, resource_team, capacity_per_week, status, ext_data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        person_id, input_data.name, input_data.role, input_data.resource_team,
        input_data.capacity_per_week, input_data.status,
        json.dumps(input_data.ext_data), now, now,
    ))
    conn.commit()
    return get_person(person_id)


def update_person(person_id: str, input_data: PersonUpdate) -> Optional[dict]:
    existing = get_person(person_id)
    if not existing:
        return None

    conn = get_connection()
    fields = []
    params = []

    for f in ["name", "role", "resource_team", "capacity_per_week", "status"]:
        val = getattr(input_data, f)
        if val is not None:
            fields.append(f"{f} = ?")
            params.append(val)

    if input_data.ext_data is not None:
        fields.append("ext_data = ?")
        params.append(json.dumps(input_data.ext_data))

    if not fields:
        return existing

    fields.append("updated_at = datetime('now')")
    params.append(person_id)
    conn.execute(f"UPDATE persons SET {', '.join(fields)} WHERE id = ?", params)
    conn.commit()
    return get_person(person_id)


def delete_person(person_id: str) -> bool:
    conn = get_connection()
    cursor = conn.execute("DELETE FROM persons WHERE id = ?", (person_id,))
    conn.commit()
    return cursor.rowcount > 0


def get_person_tasks(person_id: str) -> list[dict]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM tasks ORDER BY updated_at DESC").fetchall()
    tasks = [_row_to_task(r) for r in rows]
    result = []
    for task in tasks:
        contributors = task.get("contributors") or []
        person_contrib = next((item for item in contributors if item.get("person_id") == person_id), None)
        if task.get("assignee_id") != person_id and not person_contrib:
            continue
        task_copy = dict(task)
        task_copy["person_investment_ratio"] = (
            person_contrib.get("investment_ratio")
            if person_contrib
            else task.get("investment_ratio")
        )
        task_copy["person_contribution_role"] = (
            person_contrib.get("role")
            if person_contrib
            else ("owner" if task.get("assignee_id") == person_id else None)
        )
        result.append(task_copy)
    return result


def get_person_workload(person_id: str) -> dict:
    from datetime import datetime

    person = get_person(person_id)
    tasks = get_person_tasks(person_id)
    active = [t for t in tasks if t["status"] not in ("completed", "cancelled")]

    # Count by status
    blocked_count = sum(1 for t in active if t["status"] == "blocked")
    high_priority_count = sum(1 for t in active if t.get("priority") in ("critical", "high"))

    # Stale: in_progress + updated_at >= 3 days ago
    stale_count = 0
    for t in active:
        if t["status"] == "in_progress" and t.get("updated_at"):
            try:
                days = (datetime.utcnow() - datetime.fromisoformat(t["updated_at"])).days
                if days >= 3:
                    stale_count += 1
            except (ValueError, TypeError):
                pass

    needs_pm_count = sum(1 for t in active if t.get("needs_pm_help") and t["needs_pm_help"] != "no")

    return {
        "person": person,
        "total_investment_ratio": sum(t.get("person_investment_ratio") or 0 for t in active),
        "total_workload": sum((t.get("workload_estimate") or 0) * ((t.get("person_investment_ratio") or 0) / 100) for t in active),
        "task_count": len(tasks),
        "blocked_count": blocked_count,
        "high_priority_count": high_priority_count,
        "stale_count": stale_count,
        "needs_pm_count": needs_pm_count,
        "tasks": tasks,
    }
