"""Pydantic models for API request/response."""

from pydantic import BaseModel
from typing import Optional
from enum import Enum


# ===== Enums =====

class TaskCategory(str, Enum):
    requirement = "requirement"
    bug = "bug"
    alert = "alert"
    cleanup = "cleanup"
    other = "other"


class TaskStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    completed = "completed"
    blocked = "blocked"
    cancelled = "cancelled"


class TaskPriority(str, Enum):
    critical = "critical"
    high = "high"
    medium = "medium"
    low = "low"


class TaskDifficulty(str, Enum):
    easy = "easy"
    medium = "medium"
    hard = "hard"
    unknown = "unknown"


class PersonStatus(str, Enum):
    available = "available"
    busy = "busy"
    away = "away"


class SourceType(str, Enum):
    excel = "excel"
    csv = "csv"
    manual = "manual"


class ContributorRole(str, Enum):
    owner = "owner"
    support = "support"
    coordination = "coordination"


class TaskContributor(BaseModel):
    person_id: str
    investment_ratio: float
    role: ContributorRole = ContributorRole.owner


# ===== Task =====

class TaskBase(BaseModel):
    title: str
    description: str = ""
    source_id: Optional[str] = None
    source_original_id: Optional[str] = None
    category: TaskCategory = TaskCategory.other
    workload_estimate: Optional[float] = None
    delivery_date: Optional[str] = None
    actual_delivery_date: Optional[str] = None
    progress: int = 0
    status: TaskStatus = TaskStatus.pending
    priority: TaskPriority = TaskPriority.medium
    difficulty: TaskDifficulty = TaskDifficulty.unknown
    difficulty_note: Optional[str] = None
    target_version: Optional[str] = None
    project: Optional[str] = None
    workload_actual: Optional[float] = None
    blocked_by: Optional[str] = None
    next_step: Optional[str] = None
    needs_pm_help: str = "no"  # no / coordinate / decision / resource
    help_target: Optional[str] = None
    help_request: Optional[str] = None
    risk_status: str = "open"  # open / acknowledged / resolved
    risk_ack_note: Optional[str] = None
    assignee_id: Optional[str] = None
    investment_ratio: Optional[float] = None
    contributors: list[TaskContributor] = []
    tags: list[str] = []
    ext_data: dict = {}


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    source_id: Optional[str] = None
    source_original_id: Optional[str] = None
    category: Optional[TaskCategory] = None
    workload_estimate: Optional[float] = None
    delivery_date: Optional[str] = None
    actual_delivery_date: Optional[str] = None
    progress: Optional[int] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    difficulty: Optional[TaskDifficulty] = None
    difficulty_note: Optional[str] = None
    target_version: Optional[str] = None
    project: Optional[str] = None
    workload_actual: Optional[float] = None
    blocked_by: Optional[str] = None
    next_step: Optional[str] = None
    needs_pm_help: Optional[str] = None
    help_target: Optional[str] = None
    help_request: Optional[str] = None
    risk_status: Optional[str] = None
    risk_ack_note: Optional[str] = None
    assignee_id: Optional[str] = None
    investment_ratio: Optional[float] = None
    contributors: Optional[list[TaskContributor]] = None
    tags: Optional[list[str]] = None
    ext_data: Optional[dict] = None


class TaskResponse(TaskBase):
    id: str
    created_at: str
    updated_at: str


# ===== Person =====

class PersonBase(BaseModel):
    name: str
    role: str = ""
    resource_team: Optional[str] = None
    capacity_per_week: float = 5
    status: PersonStatus = PersonStatus.available
    ext_data: dict = {}


class PersonCreate(PersonBase):
    pass


class PersonUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    resource_team: Optional[str] = None
    capacity_per_week: Optional[float] = None
    status: Optional[PersonStatus] = None
    ext_data: Optional[dict] = None


class PersonResponse(PersonBase):
    id: str
    created_at: str
    updated_at: str


class PersonWorkload(BaseModel):
    person: PersonResponse
    total_investment_ratio: float
    total_workload: float
    task_count: int
    tasks: list[TaskResponse]


# ===== Source =====

class SourceCreate(BaseModel):
    name: str
    type: SourceType
    config: dict = {}


class SourceUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[SourceType] = None
    config: Optional[dict] = None


class SourceResponse(BaseModel):
    id: str
    name: str
    type: str
    config: dict
    created_at: str


# ===== ImportLog =====

class ImportLogResponse(BaseModel):
    id: str
    source_id: str
    timestamp: str
    records_imported: int
    records_failed: int
    status: str
    error_detail: Optional[str] = None


# ===== Dashboard =====

class DashboardSummary(BaseModel):
    total_tasks: int
    in_progress: int
    completed: int
    overdue: int
    blocked: int
    by_category: dict[str, int]
    by_status: dict[str, int]


class RiskItem(BaseModel):
    rule_id: str
    rule_name: str
    severity: str  # critical / warning / info
    message: str
    task: Optional[TaskResponse] = None
    person: Optional[PersonResponse] = None


class ProjectSummary(BaseModel):
    name: str
    total: int
    in_progress: int
    completed: int
    overdue: int
    blocked: int
    workload_total: float
    workload_done: float


class AuditLogResponse(BaseModel):
    id: str
    entity_type: str
    entity_id: str
    action: str
    changes: dict
    operator: str
    created_at: str
