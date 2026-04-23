"""Dashboard router."""

from fastapi import APIRouter
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def get_summary():
    return dashboard_service.get_summary()


@router.get("/risks")
def get_risks():
    return dashboard_service.get_risks()
