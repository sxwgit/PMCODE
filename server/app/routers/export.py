"""Export router - export tasks to CSV/Excel."""

import csv
import io
from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.services import task_service

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/tasks/csv")
def export_tasks_csv(
    source_id: str | None = None,
    category: str | None = None,
    assignee_id: str | None = None,
    status: str | None = None,
    priority: str | None = None,
    target_version: str | None = None,
):
    """Export tasks as CSV file."""
    tasks = task_service.list_tasks(
        source_id=source_id, category=category,
        assignee_id=assignee_id, status=status,
        priority=priority, target_version=target_version,
    )

    output = io.StringIO()
    if not tasks:
        return StreamingResponse(
            iter([""]), media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=tasks_export.csv"},
        )

    columns = [
        ("id", "ID"), ("title", "标题"), ("description", "描述"),
        ("category", "分类"), ("status", "状态"), ("priority", "优先级"),
        ("difficulty", "困难度"), ("difficulty_note", "困难说明"),
        ("target_version", "目标版本"),
        ("workload_estimate", "工作量(人天)"), ("delivery_date", "交付日期"),
        ("progress", "进度(%)"), ("investment_ratio", "投入比(%)"),
        ("contributors_summary", "投入分配"),
        ("help_target", "求助对象"), ("help_request", "求助内容"),
        ("tags", "标签"), ("created_at", "创建时间"), ("updated_at", "更新时间"),
    ]

    writer = csv.writer(output)
    writer.writerow([label for _, label in columns])
    for t in tasks:
        export_task = dict(t)
        export_task["contributors_summary"] = " / ".join(
            f'{item.get("person_id", "")}:{item.get("investment_ratio", "")}%'
            for item in export_task.get("contributors") or []
        )
        writer.writerow([export_task.get(key, "") for key, _ in columns])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8-sig",
        headers={"Content-Disposition": "attachment; filename=tasks_export.csv"},
    )
