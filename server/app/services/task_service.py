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


def _contributor_dicts(contributors) -> list[dict]:
    if not contributors:
        return []
    result = []
    for item in contributors:
        if isinstance(item, dict):
            result.append(item)
        else:
            result.append(item.model_dump())
    return result


def _derive_assignee_id(
    assignee_id: str | None,
    contributors: list[dict],
    fallback_assignee_id: str | None = None,
) -> str | None:
    if assignee_id:
        return assignee_id
    if fallback_assignee_id and (
        not contributors or any(item.get("person_id") == fallback_assignee_id for item in contributors)
    ):
        return fallback_assignee_id
    owner = next((item.get("person_id") for item in contributors if item.get("role") == "owner"), None)
    if owner:
        return owner
    if contributors:
        return contributors[0].get("person_id")
    return None


def _validate_task_assignment(assignee_id: str | None, contributors: list[dict]) -> None:
    if assignee_id and contributors and not any(item.get("person_id") == assignee_id for item in contributors):
        raise ValueError("assignee_id must appear in contributors")


def _investment_ratio_for_assignee(
    contributors: list[dict],
    assignee_id: str | None,
    fallback: float | None,
) -> float | None:
    if assignee_id:
        for item in contributors:
            if item.get("person_id") == assignee_id:
                return item.get("investment_ratio")
    if contributors:
        return contributors[0].get("investment_ratio")
    return fallback


def list_tasks(
    source_id: Optional[str] = None,
    category: Optional[str] = None,
    assignee_id: Optional[str] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    difficulty: Optional[str] = None,
    target_version: Optional[str] = None,
    project: Optional[str] = None,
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
    if project:
        clauses.append("project = ?")
        params.append(project)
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
    contributor_dicts = _contributor_dicts(input_data.contributors)
    assignee_id = _derive_assignee_id(input_data.assignee_id, contributor_dicts)
    _validate_task_assignment(assignee_id, contributor_dicts)
    conn.execute("""
        INSERT INTO tasks (id, title, description, source_id, source_original_id, category,
            workload_estimate, delivery_date, actual_delivery_date, progress, status, priority,
            difficulty, difficulty_note, target_version, project, workload_actual, blocked_by,
            next_step, needs_pm_help, help_target, help_request, risk_status, risk_ack_note,
            assignee_id, investment_ratio, contributors, tags, ext_data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        task_id, input_data.title, input_data.description,
        input_data.source_id, input_data.source_original_id, input_data.category,
        input_data.workload_estimate, input_data.delivery_date, input_data.actual_delivery_date,
        input_data.progress, input_data.status, input_data.priority,
        input_data.difficulty, input_data.difficulty_note, input_data.target_version,
        input_data.project, input_data.workload_actual, input_data.blocked_by,
        input_data.next_step, input_data.needs_pm_help, input_data.help_target,
        input_data.help_request, input_data.risk_status, input_data.risk_ack_note,
        assignee_id,
        _investment_ratio_for_assignee(contributor_dicts, assignee_id, input_data.investment_ratio),
        _json_dumps(contributor_dicts),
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
    provided_fields = input_data.model_fields_set

    simple_fields = [
        "title", "description", "source_id", "source_original_id", "category",
        "workload_estimate", "delivery_date", "actual_delivery_date", "progress",
        "status", "priority", "difficulty", "difficulty_note", "target_version",
        "project", "workload_actual",
        "blocked_by",
        "next_step", "needs_pm_help", "help_target", "help_request",
        "risk_status", "risk_ack_note",
    ]
    for f in simple_fields:
        if f in provided_fields:
            val = getattr(input_data, f)
            fields.append(f"{f} = ?")
            params.append(val)

    next_contributors = (
        _contributor_dicts(input_data.contributors)
        if "contributors" in provided_fields
        else (existing.get("contributors") or [])
    )
    if "assignee_id" in provided_fields:
        next_assignee_id = (
            input_data.assignee_id
            if input_data.assignee_id is not None
            else _derive_assignee_id(None, next_contributors, None)
        )
    else:
        next_assignee_id = _derive_assignee_id(
            existing.get("assignee_id"),
            next_contributors,
            fallback_assignee_id=existing.get("assignee_id"),
        )
    _validate_task_assignment(next_assignee_id, next_contributors)

    if "assignee_id" in provided_fields or "contributors" in provided_fields:
        fields.append("assignee_id = ?")
        params.append(next_assignee_id)

    if "investment_ratio" in provided_fields and "contributors" not in provided_fields and "assignee_id" not in provided_fields:
        fields.append("investment_ratio = ?")
        params.append(input_data.investment_ratio)

    if "tags" in provided_fields:
        fields.append("tags = ?")
        params.append(_json_dumps(input_data.tags or []))
    if "contributors" in provided_fields:
        fields.append("contributors = ?")
        params.append(_json_dumps(next_contributors))
        fields.append("investment_ratio = ?")
        params.append(_investment_ratio_for_assignee(next_contributors, next_assignee_id, existing.get("investment_ratio")))
    elif "assignee_id" in provided_fields:
        fields.append("investment_ratio = ?")
        params.append(_investment_ratio_for_assignee(next_contributors, next_assignee_id, existing.get("investment_ratio")))
    if "ext_data" in provided_fields:
        fields.append("ext_data = ?")
        params.append(_json_dumps(input_data.ext_data or {}))

    if not fields:
        return existing

    # Build change record
    changes = {}
    field_names = [f.split(" = ")[0] for f in fields if f != "updated_at = datetime('now')"]
    for fname in field_names:
        old_val = existing.get(fname)
        idx = next((i for i, f in enumerate(fields) if f.startswith(fname + " =")), None)
        if idx is not None:
            new_val = params[idx]
            if old_val != new_val:
                changes[fname] = {"old": old_val, "new": new_val}

    fields.append("updated_at = datetime('now')")
    params.append(task_id)
    conn.execute(f"UPDATE tasks SET {', '.join(fields)} WHERE id = ?", params)

    if changes:
        _log_audit(conn, "task", task_id, "update", changes)

    conn.commit()
    return get_task(task_id)


def delete_task(task_id: str) -> bool:
    conn = get_connection()
    cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    conn.commit()
    return cursor.rowcount > 0


def get_dependency_chain(task_id: str) -> list[dict]:
    """Recursively resolve blocked_by dependencies."""
    visited = set()
    chain = []

    def _resolve(tid: str):
        if tid in visited:
            return
        visited.add(tid)
        task = get_task(tid)
        if not task:
            return
        blocked_by = task.get("blocked_by")
        if blocked_by:
            for dep_id in blocked_by.split(","):
                dep_id = dep_id.strip()
                if dep_id:
                    _resolve(dep_id)
        chain.append(task)

    _resolve(task_id)
    return chain


def _log_audit(conn, entity_type: str, entity_id: str, action: str, changes: dict):
    conn.execute("""
        INSERT INTO audit_logs (id, entity_type, entity_id, action, changes, operator, created_at)
        VALUES (?, ?, ?, ?, ?, 'system', datetime('now'))
    """, (str(uuid.uuid4()), entity_type, entity_id, action, json.dumps(changes, ensure_ascii=False)))


def get_task_audit_log(task_id: str) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        "SELECT * FROM audit_logs WHERE entity_type='task' AND entity_id=? ORDER BY created_at DESC",
        (task_id,),
    ).fetchall()
    result = []
    for row in rows:
        d = dict(row)
        d["changes"] = json.loads(d.get("changes") or "{}")
        result.append(d)
    return result
