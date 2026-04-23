"""Sources router."""

from fastapi import APIRouter, HTTPException
from app.models import SourceCreate, SourceUpdate
from app.services import source_service

router = APIRouter(prefix="/sources", tags=["sources"])


@router.get("")
def list_sources():
    return source_service.list_sources()


@router.get("/{source_id}")
def get_source(source_id: str):
    source = source_service.get_source(source_id)
    if not source:
        raise HTTPException(404, "Source not found")
    return source


@router.post("", status_code=201)
def create_source(input_data: SourceCreate):
    return source_service.create_source(input_data)


@router.put("/{source_id}")
def update_source(source_id: str, input_data: SourceUpdate):
    source = source_service.update_source(source_id, input_data)
    if not source:
        raise HTTPException(404, "Source not found")
    return source


@router.delete("/{source_id}", status_code=204)
def delete_source(source_id: str):
    if not source_service.delete_source(source_id):
        raise HTTPException(404, "Source not found")


@router.get("/{source_id}/logs")
def get_source_logs(source_id: str):
    source = source_service.get_source(source_id)
    if not source:
        raise HTTPException(404, "Source not found")
    return source_service.list_logs(source_id)
