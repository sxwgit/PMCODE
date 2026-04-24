"""Risk rules configuration."""

from datetime import date, datetime


def _days_until(date_str: str | None) -> int | None:
    if not date_str:
        return None
    try:
        target = date.fromisoformat(date_str)
        return (target - date.today()).days
    except (ValueError, TypeError):
        return None


def _days_since(date_str: str | None) -> int | None:
    if not date_str:
        return None
    try:
        then = datetime.fromisoformat(date_str)
        return (datetime.utcnow() - then).days
    except (ValueError, TypeError):
        return None


TASK_RISK_RULES = [
    {
        "id": "overdue",
        "name": "逾期事项",
        "severity": "critical",
        "check": lambda t: (
            t.get("delivery_date")
            and t["status"] not in ("completed", "cancelled")
            and t["delivery_date"] < date.today().isoformat()
        ),
        "message": lambda t: f'事项"{t["title"]}"已逾期（计划 {t["delivery_date"]}）',
    },
    {
        "id": "due_soon",
        "name": "即将到期",
        "severity": "warning",
        "check": lambda t: (
            t.get("delivery_date")
            and t["status"] not in ("completed", "cancelled")
            and _days_until(t["delivery_date"]) is not None
            and -3 <= _days_until(t["delivery_date"]) < 0  # type: ignore
        ),
        "message": lambda t: f'事项"{t["title"]}"即将到期（{t["delivery_date"]}）',
    },
    {
        "id": "blocked_task",
        "name": "阻塞事项",
        "severity": "critical",
        "check": lambda t: t["status"] == "blocked",
        "message": lambda t: f'事项"{t["title"]}"处于阻塞状态',
    },
    {
        "id": "stale_task",
        "name": "停滞事项",
        "severity": "warning",
        "check": lambda t: (
            t["status"] == "in_progress"
            and _days_since(t.get("updated_at")) is not None
            and _days_since(t["updated_at"]) >= 3  # type: ignore
        ),
        "message": lambda t: f'事项"{t["title"]}"已{_days_since(t["updated_at"])}天未更新',
    },
    {
        "id": "no_next_step",
        "name": "无下一步动作",
        "severity": "warning",
        "check": lambda t: (
            t["status"] == "in_progress"
            and not t.get("next_step")
        ),
        "message": lambda t: f'事项"{t["title"]}"进行中但未填写下一步动作',
    },
    {
        "id": "needs_pm",
        "name": "需要PM介入",
        "severity": "warning",
        "check": lambda t: (
            t.get("needs_pm_help")
            and t["needs_pm_help"] != "no"
            and t["status"] not in ("completed", "cancelled")
        ),
        "message": lambda t: {
            "coordinate": "需要协调",
            "decision": "需要决策",
            "resource": "需要资源",
        }.get(t.get("needs_pm_help"), "需要介入") + f'：事项"{t["title"]}"',
    },
    {
        "id": "missing_help_request",
        "name": "协助诉求不明确",
        "severity": "warning",
        "check": lambda t: (
            t.get("needs_pm_help")
            and t["needs_pm_help"] != "no"
            and not t.get("help_request")
            and t["status"] not in ("completed", "cancelled")
        ),
        "message": lambda t: f'事项"{t["title"]}"已标记需要协助，但未填写求助内容',
    },
    {
        "id": "no_assignee",
        "name": "无责任人",
        "severity": "warning",
        "check": lambda t: (
            not t.get("assignee_id")
            and not t.get("contributors")
            and t["status"] not in ("completed", "cancelled")
        ),
        "message": lambda t: f'事项"{t["title"]}"未分配责任人',
    },
    {
        "id": "unknown_difficulty",
        "name": "困难不明确",
        "severity": "info",
        "check": lambda t: t.get("difficulty") == "unknown" and t["status"] == "in_progress",
        "message": lambda t: f'事项"{t["title"]}"困难度未知且正在进行中',
    },
]

PERSON_RISK_RULES = [
    {
        "id": "overload",
        "name": "人员超载",
        "severity": "critical",
        "check": lambda p, w: w["total_investment_ratio"] > 100,
        "message": lambda p, w: f'{p["name"]}负载 {w["total_investment_ratio"]}%（超过100%）',
    },
    {
        "id": "high_load",
        "name": "高负载",
        "severity": "warning",
        "check": lambda p, w: 80 <= w["total_investment_ratio"] <= 100,
        "message": lambda p, w: f'{p["name"]}负载 {w["total_investment_ratio"]}%（高负载）',
    },
    {
        "id": "idle",
        "name": "人员闲置",
        "severity": "info",
        "check": lambda p, w: p["status"] == "available" and w["task_count"] == 0,
        "message": lambda p, w: f'{p["name"]}当前无分配事项',
    },
]
