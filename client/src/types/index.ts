export type TaskCategory = 'requirement' | 'bug' | 'alert' | 'cleanup' | 'other'
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked' | 'cancelled'
export type TaskPriority = 'critical' | 'high' | 'medium' | 'low'
export type TaskDifficulty = 'easy' | 'medium' | 'hard' | 'unknown'
export type PersonStatus = 'available' | 'busy' | 'away'
export type SourceType = 'excel' | 'csv' | 'manual'
export type ContributorRole = 'owner' | 'support' | 'coordination'

export interface TaskContributor {
  person_id: string
  investment_ratio: number
  role: ContributorRole
}

export interface Task {
  id: string
  title: string
  description: string
  source_id: string | null
  source_original_id: string | null
  category: TaskCategory
  workload_estimate: number | null
  delivery_date: string | null
  actual_delivery_date: string | null
  progress: number
  status: TaskStatus
  priority: TaskPriority
  difficulty: TaskDifficulty
  difficulty_note: string | null
  target_version: string | null
  project: string | null
  workload_actual: number | null
  blocked_by: string | null
  risk_status: string
  risk_ack_note: string | null
  next_step: string | null
  needs_pm_help: string // 'no' | 'coordinate' | 'decision' | 'resource'
  help_target: string | null
  help_request: string | null
  assignee_id: string | null
  investment_ratio: number | null
  contributors: TaskContributor[]
  tags: string[]
  ext_data: Record<string, unknown>
  created_at: string
  updated_at: string
  person_investment_ratio?: number | null
  person_contribution_role?: ContributorRole | null
}

export interface Person {
  id: string
  name: string
  role: string
  resource_team: string | null
  capacity_per_week: number
  status: PersonStatus
  ext_data: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Source {
  id: string
  name: string
  type: SourceType
  config: { fieldMapping?: Record<string, string>; [key: string]: unknown }
  created_at: string
}

export interface PersonWorkload {
  person: Person
  total_investment_ratio: number
  total_workload: number
  task_count: number
  blocked_count: number
  high_priority_count: number
  stale_count: number
  needs_pm_count: number
  tasks: Task[]
}

export interface DashboardSummary {
  total_tasks: number
  in_progress: number
  completed: number
  overdue: number
  blocked: number
  by_category: Record<string, number>
  by_status: Record<string, number>
}

export interface RiskItem {
  rule_id: string
  rule_name: string
  severity: 'critical' | 'warning' | 'info'
  message: string
  task?: Task
  person?: Person
}

export interface ProjectSummary {
  name: string
  total: number
  in_progress: number
  completed: number
  overdue: number
  blocked: number
  needs_pm: number
  workload_total: number
  workload_done: number
  status: 'normal' | 'risk' | 'delayed' | 'done'
  next_due_date: string | null
  focus_task_id: string | null
  focus_task_title: string | null
}

export interface ProjectAlert {
  name: string
  overdue: number
  blocked: number
  needs_pm: number
}

export interface ActionItems {
  overdue: Task[]
  blocked: Task[]
  needs_pm: Task[]
  no_next_step: Task[]
  stale: Task[]
  project_alerts: ProjectAlert[]
}

export interface WorkbenchData {
  spotlight_tasks: Task[]
  due_soon: Task[]
  blocked: Task[]
  needs_pm: Task[]
  project_alerts: ProjectAlert[]
}

export interface MeetingPersonFocus {
  person_id: string
  person_name: string
  resource_team: string | null
  status: string
  active_count: number
  blocked_count: number
  high_priority_count: number
  needs_pm_count: number
  focus_task_id: string
  focus_task_title: string
  focus_task_status: TaskStatus
  focus_task_project: string | null
  focus_task_next_step: string | null
}

export interface MeetingViewData {
  project_review: ProjectSummary[]
  person_focus: MeetingPersonFocus[]
  discussion_tasks: Task[]
}
