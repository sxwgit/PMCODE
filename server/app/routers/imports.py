"""Import router - file upload, preview, and import execution."""

import json
from fastapi import APIRouter, UploadFile, File, Form, HTTPException

from app.adapters import get_adapter
from app.models import TaskCreate, PersonCreate
from app.services import task_service, person_service, source_service

router = APIRouter(prefix="/import", tags=["import"])

# Task fields that can be mapped from source columns
MAPPABLE_FIELDS = [
    {"value": "title", "label": "标题"},
    {"value": "description", "label": "描述"},
    {"value": "category", "label": "分类"},
    {"value": "status", "label": "状态"},
    {"value": "priority", "label": "优先级"},
    {"value": "difficulty", "label": "困难度"},
    {"value": "difficulty_note", "label": "困难说明"},
    {"value": "workload_estimate", "label": "工作量(人天)"},
    {"value": "delivery_date", "label": "交付日期"},
    {"value": "progress", "label": "进度(%)"},
    {"value": "investment_ratio", "label": "投入比(%)"},
    {"value": "assignee_name", "label": "责任人姓名"},
    {"value": "source_original_id", "label": "来源原始ID"},
    {"value": "target_version", "label": "目标版本"},
    {"value": "project", "label": "项目"},
    {"value": "workload_actual", "label": "实际工作量(人天)"},
    {"value": "next_step", "label": "下一步动作"},
    {"value": "needs_pm_help", "label": "需要PM介入"},
    {"value": "help_target", "label": "求助对象"},
    {"value": "help_request", "label": "求助内容"},
]


@router.get("/mappable-fields")
def get_mappable_fields():
    """Return the list of fields that can be mapped from source columns."""
    return MAPPABLE_FIELDS


@router.post("/preview")
async def preview_import(
    file: UploadFile = File(...),
    source_type: str = Form(...),
):
    """Parse an uploaded file and return columns + preview rows, without importing."""
    adapter = get_adapter(source_type)
    if not adapter:
        raise HTTPException(400, f"Unsupported source type: {source_type}")

    content = await file.read()
    try:
        records = adapter.parse(content)
    except Exception as e:
        raise HTTPException(400, f"Failed to parse file: {str(e)}")

    if not records:
        return {"columns": [], "rows": [], "total": 0}

    columns = list(records[0].keys())
    preview_rows = records[:10]  # preview first 10 rows

    return {
        "columns": columns,
        "rows": preview_rows,
        "total": len(records),
    }


@router.post("/execute")
async def execute_import(
    file: UploadFile = File(...),
    source_id: str = Form(...),
    mapping: str = Form(...),  # JSON string: {"源列名": "task_field"}
):
    """Execute the import: parse file, map fields, create tasks."""
    source = source_service.get_source(source_id)
    if not source:
        raise HTTPException(404, "Source not found")

    adapter = get_adapter(source["type"])
    if not adapter:
        raise HTTPException(400, f"No adapter for source type: {source['type']}")

    field_mapping = json.loads(mapping)
    content = await file.read()

    try:
        records = adapter.parse(content)
    except Exception as e:
        # Log failure
        source_service.create_log(source_id, 0, 0, "failed", str(e))
        raise HTTPException(400, f"Parse error: {str(e)}")

    imported = 0
    failed = 0
    errors = []

    for i, raw in enumerate(records):
        mapped = adapter.map_to_task(raw, field_mapping)
        valid, validation_errors = adapter.validate(mapped)

        if not valid:
            failed += 1
            errors.append(f"Row {i + 1}: {'; '.join(validation_errors)}")
            continue

        # Handle assignee_name → lookup or create person
        assignee_name = mapped.pop("assignee_name", None)
        if assignee_name:
            person = person_service.get_person_by_name(assignee_name)
            if not person:
                person = person_service.create_person(PersonCreate(name=assignee_name))
            mapped["assignee_id"] = person["id"]

        # Convert numeric fields
        for num_field in ("workload_estimate", "workload_actual", "investment_ratio", "progress"):
            if num_field in mapped and mapped[num_field] is not None:
                try:
                    mapped[num_field] = float(mapped[num_field])
                    if num_field == "progress":
                        mapped[num_field] = int(mapped[num_field])
                except (ValueError, TypeError):
                    mapped[num_field] = None

        # Set source_id
        mapped["source_id"] = source_id

        try:
            task_service.create_task(TaskCreate(**mapped))
            imported += 1
        except Exception as e:
            failed += 1
            errors.append(f"Row {i + 1}: {str(e)}")

    status = "success" if failed == 0 else ("partial" if imported > 0 else "failed")
    source_service.create_log(source_id, imported, failed, status, "\n".join(errors[:10]) if errors else None)

    return {
        "imported": imported,
        "failed": failed,
        "total": len(records),
        "status": status,
        "errors": errors[:20],
    }
