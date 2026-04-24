"""Tasks router."""

from fastapi import APIRouter, HTTPException
from app.models import TaskCreate, TaskUpdate
from app.services import task_service

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("")
def list_tasks(
    source_id: str | None = None,
    category: str | None = None,
    assignee_id: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    difficulty: str | None = None,
    target_version: str | None = None,
    project: str | None = None,
    needs_pm_help: str | None = None,
    delivery_date_from: str | None = None,
    delivery_date_to: str | None = None,
    search: str | None = None,
):
    return task_service.list_tasks(
        source_id=source_id, category=category, assignee_id=assignee_id,
        status=status, priority=priority, difficulty=difficulty,
        target_version=target_version, project=project,
        needs_pm_help=needs_pm_help,
        delivery_date_from=delivery_date_from, delivery_date_to=delivery_date_to,
        search=search,
    )


@router.get("/{task_id}")
def get_task(task_id: str):
    task = task_service.get_task(task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    return task


@router.post("", status_code=201)
def create_task(input_data: TaskCreate):
    return task_service.create_task(input_data)


@router.put("/{task_id}")
def update_task(task_id: str, input_data: TaskUpdate):
    task = task_service.update_task(task_id, input_data)
    if not task:
        raise HTTPException(404, "Task not found")
    return task


@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: str):
    if not task_service.delete_task(task_id):
        raise HTTPException(404, "Task not found")


@router.post("/batch-update")
def batch_update_tasks(body: dict):
    task_ids = body.get("task_ids", [])
    updates = body.get("updates", {})
    if not task_ids or not updates:
        raise HTTPException(400, "task_ids and updates are required")

    updated = []
    for tid in task_ids:
        result = task_service.update_task(tid, TaskUpdate(**updates))
        if result:
            updated.append(result)
    return {"updated_count": len(updated), "tasks": updated}


@router.get("/{task_id}/dependencies")
def get_dependencies(task_id: str):
    return task_service.get_dependency_chain(task_id)


@router.get("/{task_id}/audit-log")
def get_audit_log(task_id: str):
    return task_service.get_task_audit_log(task_id)
