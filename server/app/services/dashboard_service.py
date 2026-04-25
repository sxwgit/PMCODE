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
    today = date.today()
    today_iso = today.isoformat()

    projects: dict[str, dict] = {}
    for t in all_tasks:
        key = t.get("project") or "未分类"
        if key not in projects:
            projects[key] = {
                "name": key, "total": 0, "in_progress": 0, "completed": 0,
                "overdue": 0, "blocked": 0, "needs_pm": 0,
                "workload_total": 0.0, "workload_done": 0.0,
                "status": "normal",
                "next_due_date": None,
                "focus_task_id": None,
                "focus_task_title": None,
            }
        p = projects[key]
        p["total"] += 1
        if t["status"] == "in_progress":
            p["in_progress"] += 1
        if t["status"] == "completed":
            p["completed"] += 1
        if t["status"] == "blocked":
            p["blocked"] += 1
        if (t.get("delivery_date") and t["delivery_date"] < today_iso
                and t["status"] not in ("completed", "cancelled")):
            p["overdue"] += 1
        if t.get("needs_pm_help") and t["needs_pm_help"] != "no" and t["status"] not in ("completed", "cancelled"):
            p["needs_pm"] += 1
        wl = t.get("workload_estimate") or 0
        p["workload_total"] += wl
        if t["status"] == "completed":
            p["workload_done"] += wl

        due_days = _days_until_due(t.get("delivery_date"), today)
        if t["status"] not in ("completed", "cancelled") and due_days is not None:
            if p["next_due_date"] is None or t["delivery_date"] < p["next_due_date"]:
                p["next_due_date"] = t["delivery_date"]

        current_focus = p["focus_task_title"]
        if t["status"] not in ("completed", "cancelled"):
            candidate = (
                0 if t.get("needs_pm_help") and t.get("needs_pm_help") != "no" else 1,
                0 if t["status"] == "blocked" else 1,
                0 if (t.get("delivery_date") and t["delivery_date"] < today_iso) else 1,
                _priority_rank(t.get("priority")),
                due_days if due_days is not None else 999,
                t.get("updated_at") or "",
            )
            current = p.get("_focus_rank")
            if current is None or candidate < current:
                p["_focus_rank"] = candidate
                p["focus_task_id"] = t["id"]
                p["focus_task_title"] = t["title"]

    for project in projects.values():
        if project["total"] > 0 and project["completed"] == project["total"]:
            project["status"] = "done"
        elif project["overdue"] > 0:
            project["status"] = "delayed"
        elif project["blocked"] > 0 or project["needs_pm"] > 0:
            project["status"] = "risk"
        else:
            project["status"] = "normal"
        project.pop("_focus_rank", None)
    return sorted(projects.values(), key=lambda item: (
        {"delayed": 0, "risk": 1, "normal": 2, "done": 3}.get(item["status"], 9),
        -item["overdue"],
        -item["blocked"],
        item["name"],
    ))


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


def _priority_rank(value: str | None) -> int:
    order = {
        "critical": 0,
        "high": 1,
        "medium": 2,
        "low": 3,
    }
    return order.get(value or "", 9)


def _status_rank(value: str | None) -> int:
    order = {
        "blocked": 0,
        "in_progress": 1,
        "pending": 2,
        "completed": 3,
        "cancelled": 4,
    }
    return order.get(value or "", 9)


def _days_until_due(date_str: str | None, today: date) -> int | None:
    if not date_str:
        return None
    try:
        due = date.fromisoformat(date_str)
        return (due - today).days
    except ValueError:
        return None


def get_workbench() -> dict:
    all_tasks = task_service.list_tasks()
    today = date.today()
    today_iso = today.isoformat()
    action_items = get_action_items()

    active_tasks = [
        task for task in all_tasks
        if task["status"] not in ("completed", "cancelled")
    ]

    due_soon = [
        task for task in active_tasks
        if (days := _days_until_due(task.get("delivery_date"), today)) is not None and 0 <= days <= 7
    ]
    due_soon.sort(key=lambda task: (
        _days_until_due(task.get("delivery_date"), today),
        _priority_rank(task.get("priority")),
        _status_rank(task.get("status")),
        task.get("updated_at") or "",
    ))

    spotlight_tasks = sorted(
        active_tasks,
        key=lambda task: (
            0 if task.get("needs_pm_help") and task.get("needs_pm_help") != "no" else 1,
            0 if task.get("status") == "blocked" else 1,
            0 if (task.get("delivery_date") and task["delivery_date"] < today_iso) else 1,
            _priority_rank(task.get("priority")),
            _days_until_due(task.get("delivery_date"), today) if _days_until_due(task.get("delivery_date"), today) is not None else 999,
            task.get("updated_at") or "",
        ),
    )[:8]

    return {
        "spotlight_tasks": spotlight_tasks,
        "due_soon": due_soon[:8],
        "blocked": action_items["blocked"][:8],
        "needs_pm": action_items["needs_pm"][:8],
        "project_alerts": action_items["project_alerts"][:8],
    }


def get_meeting_view() -> dict:
    today = date.today()
    today_iso = today.isoformat()
    all_tasks = task_service.list_tasks()
    projects = get_project_summary()
    action_items = get_action_items()
    persons = person_service.list_persons()

    discussion_map: dict[str, dict] = {}
    for bucket in ("blocked", "needs_pm", "overdue", "no_next_step", "stale"):
        for task in action_items[bucket]:
            discussion_map[task["id"]] = task

    discussion_tasks = sorted(
        discussion_map.values(),
        key=lambda task: (
            0 if task.get("status") == "blocked" else 1,
            0 if task.get("needs_pm_help") and task.get("needs_pm_help") != "no" else 1,
            0 if (task.get("delivery_date") and task["delivery_date"] < today_iso) else 1,
            _priority_rank(task.get("priority")),
            _days_until_due(task.get("delivery_date"), today) if _days_until_due(task.get("delivery_date"), today) is not None else 999,
            task.get("updated_at") or "",
        ),
    )[:12]

    person_focus = []
    for person in persons:
        workload = person_service.get_person_workload(person["id"])
        active_tasks = [
            task for task in workload["tasks"]
            if task["status"] not in ("completed", "cancelled")
        ]
        if not active_tasks:
            continue

        focus_task = sorted(
            active_tasks,
            key=lambda task: (
                0 if task.get("status") == "blocked" else 1,
                0 if task.get("needs_pm_help") and task.get("needs_pm_help") != "no" else 1,
                _priority_rank(task.get("priority")),
                _days_until_due(task.get("delivery_date"), today) if _days_until_due(task.get("delivery_date"), today) is not None else 999,
                task.get("updated_at") or "",
            ),
        )[0]

        person_focus.append({
            "person_id": person["id"],
            "person_name": person["name"],
            "resource_team": person.get("resource_team"),
            "status": person.get("status"),
            "active_count": len(active_tasks),
            "blocked_count": workload["blocked_count"],
            "high_priority_count": workload["high_priority_count"],
            "needs_pm_count": workload["needs_pm_count"],
            "focus_task_id": focus_task["id"],
            "focus_task_title": focus_task["title"],
            "focus_task_status": focus_task["status"],
            "focus_task_project": focus_task.get("project"),
            "focus_task_next_step": focus_task.get("next_step"),
        })

    person_focus.sort(key=lambda item: (
        -item["blocked_count"],
        -item["high_priority_count"],
        -item["needs_pm_count"],
        -item["active_count"],
        item["person_name"],
    ))

    return {
        "project_review": [project for project in projects if project["status"] != "done"][:12],
        "person_focus": person_focus[:12],
        "discussion_tasks": discussion_tasks,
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
