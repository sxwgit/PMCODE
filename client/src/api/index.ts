import type { Task, Person, Source, PersonWorkload, DashboardSummary, RiskItem, ProjectSummary, ActionItems, WorkbenchData, MeetingViewData } from '../types/index.js'

const BASE = '/api/v1'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (res.status === 204) return undefined as T
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json()
}

// ===== Tasks =====

export async function fetchTasks(params?: Record<string, string>) {
  const qs = params ? '?' + new URLSearchParams(params).toString() : ''
  return request<Task[]>(`/tasks${qs}`)
}

export async function fetchTask(id: string) {
  return request<Task>(`/tasks/${id}`)
}

export async function createTask(data: Partial<Task>) {
  return request<Task>('/tasks', { method: 'POST', body: JSON.stringify(data) })
}

export async function updateTask(id: string, data: Partial<Task>) {
  return request<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) })
}

export async function deleteTask(id: string) {
  return request<void>(`/tasks/${id}`, { method: 'DELETE' })
}

export async function batchUpdateTasks(taskIds: string[], updates: Record<string, unknown>) {
  return request<{ updated_count: number; tasks: Task[] }>('/tasks/batch-update', {
    method: 'POST',
    body: JSON.stringify({ task_ids: taskIds, updates }),
  })
}

// ===== Persons =====

export async function fetchPersons() {
  return request<Person[]>('/persons')
}

export async function createPerson(data: { name: string; role?: string; resource_team?: string; capacity_per_week?: number }) {
  return request<Person>('/persons', { method: 'POST', body: JSON.stringify(data) })
}

export async function updatePerson(id: string, data: Partial<Person>) {
  return request<Person>(`/persons/${id}`, { method: 'PUT', body: JSON.stringify(data) })
}

export async function deletePerson(id: string) {
  return request<void>(`/persons/${id}`, { method: 'DELETE' })
}

export async function fetchPersonWorkload(id: string) {
  return request<PersonWorkload>(`/persons/${id}/workload`)
}

// ===== Sources =====

export async function fetchSources() {
  return request<Source[]>('/sources')
}

export async function createSource(data: { name: string; type: string; config?: object }) {
  return request<Source>('/sources', { method: 'POST', body: JSON.stringify(data) })
}

export async function updateSource(id: string, data: Partial<Source>) {
  return request<Source>(`/sources/${id}`, { method: 'PUT', body: JSON.stringify(data) })
}

export async function deleteSource(id: string) {
  return request<void>(`/sources/${id}`, { method: 'DELETE' })
}

// ===== Dashboard =====

export async function fetchDashboardSummary() {
  return request<DashboardSummary>('/dashboard/summary')
}

export async function fetchRisks() {
  return request<RiskItem[]>('/dashboard/risks')
}

export async function fetchProjectSummary() {
  return request<ProjectSummary[]>('/dashboard/project-summary')
}

export async function fetchActionItems() {
  return request<ActionItems>('/dashboard/action-items')
}

export async function fetchWorkbench() {
  return request<WorkbenchData>('/dashboard/workbench')
}

export async function fetchMeetingView() {
  return request<MeetingViewData>('/dashboard/meeting-view')
}

export async function fetchTaskAuditLog(taskId: string) {
  return request<Array<{
    id: string
    entity_type: string
    entity_id: string
    action: string
    changes: Record<string, { old: unknown; new: unknown }>
    operator: string
    created_at: string
  }>>(`/tasks/${taskId}/audit-log`)
}

// ===== Import =====

export async function fetchMappableFields() {
  return request<{ value: string; label: string }[]>('/import/mappable-fields')
}

export async function previewImport(file: File, sourceType: string) {
  const form = new FormData()
  form.append('file', file)
  form.append('source_type', sourceType)
  const res = await fetch(`${BASE}/import/preview`, { method: 'POST', body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json() as Promise<{ columns: string[]; rows: Record<string, string | null>[]; total: number }>
}

export async function executeImport(file: File, sourceId: string, mapping: Record<string, string>) {
  const form = new FormData()
  form.append('file', file)
  form.append('source_id', sourceId)
  form.append('mapping', JSON.stringify(mapping))
  const res = await fetch(`${BASE}/import/execute`, { method: 'POST', body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || `HTTP ${res.status}`)
  }
  return res.json() as Promise<{ imported: number; failed: number; total: number; status: string; errors: string[] }>
}

export async function fetchSourceLogs(sourceId: string) {
  return request<ImportLog[]>(`/sources/${sourceId}/logs`)
}

// ===== Export =====

export function getExportUrl(params?: Record<string, string>) {
  const qs = params ? '?' + new URLSearchParams(params).toString() : ''
  return `${BASE}/export/tasks/csv${qs}`
}

// ===== ImportLog type =====

interface ImportLog {
  id: string
  source_id: string
  timestamp: string
  records_imported: number
  records_failed: number
  status: string
  error_detail: string | null
}
