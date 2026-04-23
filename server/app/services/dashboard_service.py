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
