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


@router.get("/project-summary")
def get_project_summary():
    return dashboard_service.get_project_summary()


@router.get("/action-items")
def get_action_items():
    return dashboard_service.get_action_items()


@router.get("/workbench")
def get_workbench():
    return dashboard_service.get_workbench()


@router.get("/meeting-view")
def get_meeting_view():
    return dashboard_service.get_meeting_view()
