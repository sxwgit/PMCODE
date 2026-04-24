"""Dashboard service - summary and risk analysis."""

from datetime import date

from app.services import task_service, person_service
from app.config.risk_rules import TASK_RISK_RULES, PERSON_RISK_RULES


def get_summary() -> dict:
    all_tasks = task_service.list_tasks()
    today = date.today().isoformat()

    by_category: dict[str, int] = {}
    by_status: dict[str, int] = {}
    in_progress = completed = overdue = blocked = 0

    for t in all_tasks:
        by_category[t["category"]] = by_category.get(t["category"], 0) + 1
        by_status[t["status"]] = by_status.get(t["status"], 0) + 1

        if t["status"] == "in_progress":
            in_progress += 1
        if t["status"] == "completed":
            completed += 1
        if t["status"] == "blocked":
            blocked += 1
        if (t.get("delivery_date") and t["delivery_date"] < today
                and t["status"] not in ("completed", "cancelled")):
            overdue += 1

    return {
        "total_tasks": len(all_tasks),
        "in_progress": in_progress,
        "completed": completed,
        "overdue": overdue,
        "blocked": blocked,
        "by_category": by_category,
        "by_status": by_status,
    }


def get_project_summary() -> list[dict]:
    all_tasks = task_service.list_tasks()
    today = date.today().isoformat()

    projects: dict[str, dict] = {}
    for t in all_tasks:
        key = t.get("project") or "未分类"
        if key not in projects:
            projects[key] = {
                "name": key, "total": 0, "in_progress": 0, "completed": 0,
                "overdue": 0, "blocked": 0, "workload_total": 0.0, "workload_done": 0.0,
            }
        p = projects[key]
        p["total"] += 1
        if t["status"] == "in_progress":
            p["in_progress"] += 1
        if t["status"] == "completed":
            p["completed"] += 1
        if t["status"] == "blocked":
            p["blocked"] += 1
        if (t.get("delivery_date") and t["delivery_date"] < today
                and t["status"] not in ("completed", "cancelled")):
            p["overdue"] += 1
        wl = t.get("workload_estimate") or 0
        p["workload_total"] += wl
        if t["status"] == "completed":
            p["workload_done"] += wl

    return list(projects.values())


def _days_since(date_str: str | None) -> int | None:
    if not date_str:
        return None
    from datetime import datetime
    try:
        then = datetime.fromisoformat(date_str)
        return (datetime.utcnow() - then).days
    except (ValueError, TypeError):
        return None


def get_action_items() -> dict:
    all_tasks = task_service.list_tasks()
    today = date.today().isoformat()

    overdue = [
        t for t in all_tasks
        if t.get("delivery_date") and t["delivery_date"] < today
        and t["status"] not in ("completed", "cancelled")
    ]
    blocked = [t for t in all_tasks if t["status"] == "blocked"]
    needs_pm = [
        t for t in all_tasks
        if t.get("needs_pm_help") and t["needs_pm_help"] != "no"
        and t["status"] not in ("completed", "cancelled")
    ]
    no_next_step = [
        t for t in all_tasks
        if t["status"] == "in_progress" and not t.get("next_step")
    ]
    stale = [
        t for t in all_tasks
        if t["status"] == "in_progress"
        and _days_since(t.get("updated_at")) is not None
        and _days_since(t.get("updated_at")) >= 3
    ]

    # project-level alerts
    projects: dict[str, dict] = {}
    for t in overdue + blocked + needs_pm:
        key = t.get("project") or "未分类"
        if key not in projects:
            projects[key] = {"name": key, "overdue": 0, "blocked": 0, "needs_pm": 0}
    for t in overdue:
        key = t.get("project") or "未分类"
        projects[key]["overdue"] += 1
    for t in blocked:
        key = t.get("project") or "未分类"
        projects[key]["blocked"] += 1
    for t in needs_pm:
        key = t.get("project") or "未分类"
        projects[key]["needs_pm"] += 1

    project_alerts = [p for p in projects.values() if p["overdue"] + p["blocked"] + p["needs_pm"] > 0]

    return {
        "overdue": overdue[:15],
        "blocked": blocked[:15],
        "needs_pm": needs_pm[:15],
        "no_next_step": no_next_step[:10],
        "stale": stale[:10],
        "project_alerts": project_alerts,
    }


def get_risks() -> list[dict]:
    risks = []
    all_tasks = task_service.list_tasks()
    all_persons = person_service.list_persons()

    for t in all_tasks:
        for rule in TASK_RISK_RULES:
            if rule["check"](t):
                risks.append({
                    "rule_id": rule["id"],
                    "rule_name": rule["name"],
                    "severity": rule["severity"],
                    "message": rule["message"](t),
                    "task": t,
                })

    for p in all_persons:
        workload = person_service.get_person_workload(p["id"])
        for rule in PERSON_RISK_RULES:
            if rule["check"](p, workload):
                risks.append({
                    "rule_id": rule["id"],
                    "rule_name": rule["name"],
                    "severity": rule["severity"],
                    "message": rule["message"](p, workload),
                    "person": p,
                })

    severity_order = {"critical": 0, "warning": 1, "info": 2}
    risks.sort(key=lambda r: severity_order.get(r["severity"], 9))
    return risks
