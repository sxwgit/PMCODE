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
    needs_pm_help: str | None = None,
    delivery_date_from: str | None = None,
    delivery_date_to: str | None = None,
    search: str | None = None,
):
    return task_service.list_tasks(
        source_id=source_id, category=category, assignee_id=assignee_id,
        status=status, priority=priority, difficulty=difficulty,
        target_version=target_version, needs_pm_help=needs_pm_help,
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
