import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Checkbox,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Radio,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd'
import {
  DeleteOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  DownloadOutlined,
  GroupOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useParams, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { createTask, deleteTask, fetchPersons, fetchSources, fetchTasks, getExportUrl, updateTask, batchUpdateTasks, fetchTaskAuditLog } from '../../api'
import type { ContributorRole, Person, Source, Task, TaskCategory, TaskDifficulty, TaskPriority, TaskStatus } from '../../types'
import TaskInsight from '../TaskInsight'
import Timeline from '../Timeline'

const categoryLabels: Record<TaskCategory, string> = {
  requirement: '需求',
  bug: '问题单',
  alert: '告警',
  cleanup: '清理',
  other: '其他',
}

const statusLabels: Record<TaskStatus, { label: string; color: string }> = {
  pending: { label: '待处理', color: 'default' },
  in_progress: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  blocked: { label: '阻塞', color: 'error' },
  cancelled: { label: '已取消', color: 'default' },
}

const priorityLabels: Record<TaskPriority, { label: string; color: string }> = {
  critical: { label: '紧急', color: 'red' },
  high: { label: '高', color: 'orange' },
  medium: { label: '中', color: 'blue' },
  low: { label: '低', color: 'default' },
}

const difficultyLabels: Record<TaskDifficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
  unknown: '未知',
}

const pmHelpLabels: Record<string, { label: string; color: string }> = {
  no: { label: '不需要', color: 'default' },
  coordinate: { label: '需要协调', color: 'orange' },
  decision: { label: '需要决策', color: 'red' },
  resource: { label: '需要资源', color: 'purple' },
}

const contributorRoleLabels: Record<ContributorRole, string> = {
  owner: '主力',
  support: '支持',
  coordination: '协调',
}

const defaultColumnOrder = [
  'title',
  'source',
  'project',
  'category',
  'target_version',
  'assignee',
  'investment_ratio',
  'workload_estimate',
  'workload_actual',
  'delivery_date',
  'progress',
  'status',
  'blocked_by',
  'priority',
  'difficulty',
  'next_step',
  'help_detail',
  'pm_help',
  'action',
]

function moveItem(items: string[], key: string, direction: -1 | 1) {
  const index = items.indexOf(key)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return items
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(nextIndex, 0, item)
  return next
}

function formatContributors(task: Task, personMap: Record<string, string>) {
  if (!task.contributors?.length) {
    return task.assignee_id && task.investment_ratio != null
      ? `${personMap[task.assignee_id] || task.assignee_id} ${task.investment_ratio}%`
      : '-'
  }
  return task.contributors
    .map(item => `${personMap[item.person_id] || item.person_id} ${item.investment_ratio}%`)
    .join(' / ')
}

export default function TaskList() {
  const navigate = useNavigate()
  const location = useLocation()
  const [urlSearchParams] = useSearchParams()
  const pathTab = location.pathname.includes('/insight') ? 'insight' : location.pathname.includes('/timeline') ? 'timeline' : 'list'
  const [activeTab, setActiveTab] = useState(pathTab)

  const [tasks, setTasks] = useState<Task[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [columnModalOpen, setColumnModalOpen] = useState(false)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [form] = Form.useForm()
  const [groupBy, setGroupBy] = useState<string>('none')
  const [columnOrder, setColumnOrder] = useState<string[]>(defaultColumnOrder)
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<string[]>(defaultColumnOrder)

  // Initialize filters from URL search params
  const [filterStatus, setFilterStatus] = useState<string | undefined>(urlSearchParams.get('status') || undefined)
  const [filterCategory, setFilterCategory] = useState<string | undefined>(urlSearchParams.get('category') || undefined)
  const [filterAssignee, setFilterAssignee] = useState<string | undefined>(urlSearchParams.get('assignee_id') || undefined)
  const [filterPriority, setFilterPriority] = useState<string | undefined>(urlSearchParams.get('priority') || undefined)
  const [filterSource, setFilterSource] = useState<string | undefined>(urlSearchParams.get('source_id') || undefined)
  const [filterTargetVersion, setFilterTargetVersion] = useState(urlSearchParams.get('target_version') || '')
  const [filterProject, setFilterProject] = useState<string | undefined>(urlSearchParams.get('project') || undefined)
  const [filterSearch, setFilterSearch] = useState(urlSearchParams.get('search') || '')
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])
  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [batchField, setBatchField] = useState<string>('')
  const [batchValue, setBatchValue] = useState<any>(undefined)
  const [batchForm] = Form.useForm()
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false)
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [auditTaskTitle, setAuditTaskTitle] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {}
      if (filterStatus) params.status = filterStatus
      if (filterCategory) params.category = filterCategory
      if (filterAssignee) params.assignee_id = filterAssignee
      if (filterPriority) params.priority = filterPriority
      if (filterSource) params.source_id = filterSource
      if (filterTargetVersion.trim()) params.target_version = filterTargetVersion.trim()
      if (filterProject) params.project = filterProject
      if (filterSearch.trim()) params.search = filterSearch.trim()

      const [taskList, personList, sourceList] = await Promise.all([
        fetchTasks(Object.keys(params).length ? params : undefined),
        persons.length ? Promise.resolve(persons) : fetchPersons(),
        sources.length ? Promise.resolve(sources) : fetchSources(),
      ])

      setTasks(taskList)
      if (!persons.length) setPersons(personList)
      if (!sources.length) setSources(sourceList)
    } catch (error: any) {
      message.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openCreate = () => {
    setEditTask(null)
    form.resetFields()
    form.setFieldsValue({
      status: 'pending',
      priority: 'medium',
      difficulty: 'unknown',
      progress: 0,
      needs_pm_help: 'no',
      contributors: [],
    })
    setModalOpen(true)
  }

  const openEdit = (task: Task) => {
    setEditTask(task)
    const contributors = task.contributors?.length
      ? task.contributors
      : (task.assignee_id && task.investment_ratio != null
        ? [{ person_id: task.assignee_id, investment_ratio: task.investment_ratio, role: 'owner' }]
        : [])
    form.setFieldsValue({
      ...task,
      delivery_date: task.delivery_date ? dayjs(task.delivery_date) : undefined,
      blocked_by: task.blocked_by ? task.blocked_by.split(',').map(s => s.trim()).filter(Boolean) : [],
      contributors,
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    const values = await form.validateFields()
    const contributors = (values.contributors || [])
      .filter((item: { person_id?: string; investment_ratio?: number }) => item?.person_id)
      .map((item: { person_id: string; investment_ratio: number; role?: ContributorRole }) => ({
        person_id: item.person_id,
        investment_ratio: Number(item.investment_ratio || 0),
        role: item.role || 'support',
      }))
    const assigneeId = values.assignee_id || contributors.find((item: { role: ContributorRole }) => item.role === 'owner')?.person_id || contributors[0]?.person_id || null

    if (assigneeId && contributors.length === 0) {
      message.error('请至少填写一条投入明细')
      return
    }

    if (assigneeId && contributors.length > 0 && !contributors.some((item: { person_id: string }) => item.person_id === assigneeId)) {
      message.error('主责任人需要出现在投入明细里')
      return
    }

    const data = {
      ...values,
      delivery_date: values.delivery_date ? values.delivery_date.format('YYYY-MM-DD') : null,
      tags: values.tags || [],
      target_version: values.target_version?.trim() || null,
      project: values.project?.trim() || null,
      blocked_by: Array.isArray(values.blocked_by) ? values.blocked_by.join(',') : (values.blocked_by || null),
      help_target: values.help_target?.trim() || null,
      help_request: values.help_request?.trim() || null,
      next_step: values.next_step?.trim() || null,
      difficulty_note: values.difficulty_note?.trim() || null,
      assignee_id: assigneeId,
      contributors,
    }

    try {
      if (editTask) {
        await updateTask(editTask.id, data)
        message.success('更新成功')
      } else {
        await createTask(data)
        message.success('创建成功')
      }
      setModalOpen(false)
      load()
    } catch (error: any) {
      message.error(error.message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteTask(id)
      message.success('删除成功')
      load()
    } catch (error: any) {
      message.error(error.message)
    }
  }

  const handleBatchUpdate = async () => {
    if (!batchField || batchValue === undefined || batchValue === null || batchValue === '') {
      message.error('请选择要修改的字段和值')
      return
    }
    try {
      const result = await batchUpdateTasks(selectedRowKeys, { [batchField]: batchValue })
      message.success(`成功更新 ${result.updated_count} 条事项`)
      setBatchModalOpen(false)
      setSelectedRowKeys([])
      setBatchField('')
      setBatchValue(undefined)
      batchForm.resetFields()
      load()
    } catch (error: any) {
      message.error(error.message)
    }
  }

  const openBatchModal = (field: string) => {
    setBatchField(field)
    setBatchValue(undefined)
    batchForm.resetFields()
    setBatchModalOpen(true)
  }

  const openAuditLog = async (task: Task) => {
    setAuditTaskTitle(task.title)
    try {
      const logs = await fetchTaskAuditLog(task.id)
      setAuditLogs(logs)
    } catch {
      setAuditLogs([])
    }
    setAuditDrawerOpen(true)
  }

  const personMap = useMemo(
    () => Object.fromEntries(persons.map(person => [person.id, person.name])),
    [persons],
  )

  const sourceMap = useMemo(
    () => Object.fromEntries(sources.map(source => [source.id, source.name])),
    [sources],
  )

  const targetVersionOptions = useMemo(
    () => Array.from(new Set(tasks.map(task => task.target_version).filter(Boolean))).map(value => ({
      value: value as string,
      label: value as string,
    })),
    [tasks],
  )

  const projectOptions = useMemo(
    () => Array.from(new Set(tasks.map(task => task.project).filter(Boolean) as string[])).map(value => ({
      value,
      label: value,
    })),
    [tasks],
  )

  const columnMap = useMemo(() => ({
    title: {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      width: 220,
      ellipsis: true,
    },
    source: {
      title: '来源',
      dataIndex: 'source_id',
      key: 'source',
      width: 120,
      render: (value: string | null) => (value ? sourceMap[value] || value : '-'),
    },
    category: {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 90,
      render: (value: TaskCategory) => categoryLabels[value],
    },
    target_version: {
      title: '目标版本',
      dataIndex: 'target_version',
      key: 'target_version',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    project: {
      title: '项目',
      dataIndex: 'project',
      key: 'project',
      width: 130,
      render: (value: string | null) => value || <span style={{ color: '#bbb' }}>未分类</span>,
    },
    assignee: {
      title: '责任人',
      dataIndex: 'assignee_id',
      key: 'assignee',
      width: 100,
      render: (value: string | null) => (value ? personMap[value] || value : <Tag>未分配</Tag>),
    },
    investment_ratio: {
      title: '投入分配',
      dataIndex: 'contributors',
      key: 'investment_ratio',
      width: 260,
      ellipsis: true,
      render: (_: unknown, record: Task) => formatContributors(record, personMap),
    },
    workload_estimate: {
      title: '工作量',
      dataIndex: 'workload_estimate',
      key: 'workload_estimate',
      width: 90,
      render: (value: number | null) => (value != null ? `${value}人天` : '-'),
    },
    workload_actual: {
      title: '实际投入',
      dataIndex: 'workload_actual',
      key: 'workload_actual',
      width: 90,
      render: (value: number | null, record: Task) => {
        if (value == null) return '-'
        const est = record.workload_estimate
        const color = est && value > est ? '#ff4d4f' : '#52c41a'
        return <span style={{ color }}>{value}人天</span>
      },
    },
    delivery_date: {
      title: '交付日期',
      dataIndex: 'delivery_date',
      key: 'delivery_date',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    progress: {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      width: 130,
      render: (value: number) => <Progress percent={value} size="small" />,
    },
    status: {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (value: TaskStatus) => {
        const status = statusLabels[value]
        return <Tag color={status.color}>{status.label}</Tag>
      },
    },
    blocked_by: {
      title: '前置依赖',
      dataIndex: 'blocked_by',
      key: 'blocked_by',
      width: 140,
      ellipsis: true,
      render: (value: string | null) => {
        if (!value) return '-'
        const ids = value.split(',').map(s => s.trim()).filter(Boolean)
        return <Tag color="volcano">{ids.length} 个前置事项</Tag>
      },
    },
    priority: {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 90,
      render: (value: TaskPriority) => {
        const priority = priorityLabels[value]
        return <Tag color={priority.color}>{priority.label}</Tag>
      },
    },
    difficulty: {
      title: '困难度',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 90,
      render: (value: TaskDifficulty) => difficultyLabels[value],
    },
    next_step: {
      title: '下一步',
      dataIndex: 'next_step',
      key: 'next_step',
      width: 180,
      ellipsis: true,
      render: (value: string | null) => value || <span style={{ color: '#ff4d4f' }}>未填写</span>,
    },
    help_detail: {
      title: '求助信息',
      dataIndex: 'help_request',
      key: 'help_detail',
      width: 220,
      ellipsis: true,
      render: (_: string | null, record: Task) => {
        if (record.needs_pm_help === 'no') return '-'
        const detail = [record.help_target, record.help_request].filter(Boolean).join(' | ')
        return detail || <span style={{ color: '#fa8c16' }}>待补充</span>
      },
    },
    pm_help: {
      title: '协助类型',
      dataIndex: 'needs_pm_help',
      key: 'pm_help',
      width: 110,
      render: (value: string) => {
        const config = pmHelpLabels[value] || pmHelpLabels.no
        return value && value !== 'no' ? <Tag color={config.color}>{config.label}</Tag> : '-'
      },
    },
    action: {
      title: '操作',
      key: 'action',
      width: 120,
      fixed: 'right' as const,
      render: (_: unknown, record: Task) => (
        <Space>
          <a onClick={() => openEdit(record)}>编辑</a>
          <a onClick={() => openAuditLog(record)}>历史</a>
          <a
            onClick={() => {
              Modal.confirm({ title: '确认删除？', onOk: () => handleDelete(record.id) })
            }}
            style={{ color: 'red' }}
          >
            删除
          </a>
        </Space>
      ),
    },
  }), [personMap, sourceMap])

  const orderedColumns = columnOrder
    .filter(key => visibleColumnKeys.includes(key))
    .map(key => columnMap[key as keyof typeof columnMap])
    .filter(Boolean)

  const getGroupValue = (task: Task, field: string): string => {
    if (field === 'category') return categoryLabels[task.category] || task.category
    if (field === 'status') return statusLabels[task.status]?.label || task.status
    if (field === 'priority') return priorityLabels[task.priority]?.label || task.priority
    if (field === 'assignee_id') return task.assignee_id ? personMap[task.assignee_id] || '未知' : '未分配'
    if (field === 'source_id') return task.source_id ? sourceMap[task.source_id] || '未知' : '无来源'
    if (field === 'difficulty') return difficultyLabels[task.difficulty] || task.difficulty
    if (field === 'target_version') return task.target_version || '未设置版本'
    if (field === 'project') return task.project || '未分类'
    return '其他'
  }

  const groups = useMemo(() => {
    if (groupBy === 'none') return null
    const result: Record<string, Task[]> = {}
    for (const task of tasks) {
      const key = getGroupValue(task, groupBy)
      if (!result[key]) result[key] = []
      result[key].push(task)
    }
    return result
  }, [groupBy, tasks, personMap, sourceMap])

  const handleExport = () => {
    const params: Record<string, string> = {}
    if (filterStatus) params.status = filterStatus
    if (filterCategory) params.category = filterCategory
    if (filterAssignee) params.assignee_id = filterAssignee
    if (filterPriority) params.priority = filterPriority
    if (filterSource) params.source_id = filterSource
    if (filterTargetVersion.trim()) params.target_version = filterTargetVersion.trim()
    if (filterProject) params.project = filterProject
    window.open(getExportUrl(params), '_blank')
  }

  const resetAndReload = () => {
    setFilterSearch('')
    setFilterStatus(undefined)
    setFilterCategory(undefined)
    setFilterAssignee(undefined)
    setFilterPriority(undefined)
    setFilterSource(undefined)
    setFilterTargetVersion('')
    setFilterProject(undefined)
    setTimeout(load, 0)
  }

  const handleTabChange = (key: string) => {
    setActiveTab(key)
    if (key === 'list') navigate('/tasks', { replace: true })
    else if (key === 'insight') navigate('/tasks/insight', { replace: true })
    else if (key === 'timeline') navigate('/tasks/timeline', { replace: true })
  }

  const listContent = (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Input
          placeholder="搜索标题/描述"
          prefix={<SearchOutlined />}
          value={filterSearch}
          onChange={event => setFilterSearch(event.target.value)}
          onPressEnter={load}
          style={{ width: 200 }}
        />
        <Select
          placeholder="状态"
          allowClear
          value={filterStatus}
          onChange={value => { setFilterStatus(value); setTimeout(load, 0) }}
          style={{ width: 120 }}
          options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))}
        />
        <Select
          placeholder="分类"
          allowClear
          value={filterCategory}
          onChange={value => { setFilterCategory(value); setTimeout(load, 0) }}
          style={{ width: 120 }}
          options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))}
        />
        <Select
          placeholder="责任人"
          allowClear
          value={filterAssignee}
          onChange={value => { setFilterAssignee(value); setTimeout(load, 0) }}
          style={{ width: 120 }}
          options={persons.map(person => ({ value: person.id, label: person.name }))}
        />
        <Select
          placeholder="优先级"
          allowClear
          value={filterPriority}
          onChange={value => { setFilterPriority(value); setTimeout(load, 0) }}
          style={{ width: 120 }}
          options={Object.entries(priorityLabels).map(([value, config]) => ({ value, label: config.label }))}
        />
        <Select
          placeholder="来源"
          allowClear
          value={filterSource}
          onChange={value => { setFilterSource(value); setTimeout(load, 0) }}
          style={{ width: 160 }}
          options={sources.map(source => ({ value: source.id, label: source.name }))}
        />
        <Select
          placeholder="目标版本"
          allowClear
          showSearch
          value={filterTargetVersion || undefined}
          onChange={value => { setFilterTargetVersion(value || ''); setTimeout(load, 0) }}
          style={{ width: 150 }}
          options={targetVersionOptions}
        />
        <Select
          placeholder="项目"
          allowClear
          showSearch
          value={filterProject}
          onChange={value => { setFilterProject(value); setTimeout(load, 0) }}
          style={{ width: 150 }}
          options={projectOptions}
        />
        <Button icon={<ReloadOutlined />} onClick={resetAndReload}>重置</Button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Button icon={<SettingOutlined />} onClick={() => setColumnModalOpen(true)}>列设置</Button>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增事项</Button>
        </div>
      </div>

      <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <GroupOutlined style={{ color: '#666' }} />
        <span style={{ fontSize: 13, color: '#666' }}>分组：</span>
        <Radio.Group value={groupBy} onChange={event => setGroupBy(event.target.value)} size="small">
          <Radio.Button value="none">无</Radio.Button>
          <Radio.Button value="status">状态</Radio.Button>
          <Radio.Button value="category">分类</Radio.Button>
          <Radio.Button value="assignee_id">责任人</Radio.Button>
          <Radio.Button value="priority">优先级</Radio.Button>
          <Radio.Button value="source_id">来源</Radio.Button>
          <Radio.Button value="target_version">目标版本</Radio.Button>
          <Radio.Button value="project">项目</Radio.Button>
        </Radio.Group>
        <span style={{ fontSize: 13, color: '#999', marginLeft: 8 }}>共 {tasks.length} 条</span>
      </div>

      {selectedRowKeys.length > 0 && (
        <div style={{
          marginBottom: 12, padding: '8px 16px', background: '#e6f7ff',
          border: '1px solid #91d5ff', borderRadius: 6,
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        }}>
          <span style={{ fontWeight: 600 }}>已选 {selectedRowKeys.length} 条</span>
          <Button size="small" onClick={() => openBatchModal('status')}>批量改状态</Button>
          <Button size="small" onClick={() => openBatchModal('priority')}>批量改优先级</Button>
          <Button size="small" onClick={() => openBatchModal('project')}>批量改项目</Button>
          <Button size="small" onClick={() => openBatchModal('target_version')}>批量改版本</Button>
          <Button size="small" onClick={() => openBatchModal('assignee_id')}>批量改责任人</Button>
          <Button size="small" type="link" onClick={() => setSelectedRowKeys([])}>取消选择</Button>
        </div>
      )}

      {groups ? (
        <div>
          {Object.entries(groups).map(([groupName, groupTasks]) => (
            <div key={groupName} style={{ marginBottom: 16 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  padding: '8px 12px',
                  background: '#fafafa',
                  borderBottom: '2px solid #1890ff',
                  marginBottom: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>{groupName}</span>
                <span style={{ fontWeight: 400, color: '#999' }}>{groupTasks.length} 条</span>
              </div>
              <Table
                rowKey="id"
                columns={orderedColumns}
                dataSource={groupTasks}
                loading={loading}
                scroll={{ x: 1700 }}
                pagination={false}
                size="small"
                rowSelection={{ selectedRowKeys, onChange: keys => setSelectedRowKeys(keys as string[]) }}
              />
            </div>
          ))}
        </div>
      ) : (
        <Table
          rowKey="id"
          columns={orderedColumns}
          dataSource={tasks}
          loading={loading}
          scroll={{ x: 1700 }}
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: total => `共 ${total} 条` }}
          rowSelection={{ selectedRowKeys, onChange: keys => setSelectedRowKeys(keys as string[]) }}
        />
      )}

      <Modal
        title={editTask ? '编辑事项' : '新增事项'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={720}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input />
          </Form.Item>

          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>

          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="category" label="分类" style={{ width: 140 }}>
              <Select options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ width: 140 }}>
              <Select options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))} />
            </Form.Item>
            <Form.Item name="priority" label="优先级" style={{ width: 140 }}>
              <Select options={Object.entries(priorityLabels).map(([value, config]) => ({ value, label: config.label }))} />
            </Form.Item>
            <Form.Item name="target_version" label="目标版本" style={{ width: 180 }}>
              <Input placeholder="如 v2.3.0" />
            </Form.Item>
            <Form.Item name="project" label="项目" style={{ width: 200 }}>
              <Input placeholder="如 统一待办中心" />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="difficulty" label="困难度" style={{ width: 140 }}>
              <Select options={Object.entries(difficultyLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item name="assignee_id" label="主责任人" style={{ width: 160 }}>
              <Select allowClear options={persons.map(person => ({ value: person.id, label: person.name }))} />
            </Form.Item>
            <Form.Item name="workload_estimate" label="工作量(人天)" style={{ width: 160 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="workload_actual" label="实际投入(人天)" style={{ width: 160 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="progress" label="进度(%)" style={{ width: 140 }}>
              <InputNumber min={0} max={100} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="delivery_date" label="交付日期" style={{ width: 180 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="source_id" label="数据来源" style={{ width: 220 }}>
              <Select allowClear options={sources.map(source => ({ value: source.id, label: source.name }))} />
            </Form.Item>
          </Space>

          <Form.Item name="difficulty_note" label="困难说明">
            <Input.TextArea rows={2} placeholder="量化描述困难点和所需资源" />
          </Form.Item>

          <Form.Item name="blocked_by" label="前置依赖">
            <Select
              mode="multiple"
              placeholder="选择依赖的前置事项"
              optionFilterProp="label"
              options={tasks
                .filter(t => t.id !== editTask?.id)
                .map(t => ({ value: t.id, label: t.title }))
              }
            />
          </Form.Item>

          <Form.Item name="next_step" label="下一步动作">
            <Input placeholder="具体下一步要做什么" />
          </Form.Item>

          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="needs_pm_help" label="需要协助" style={{ width: 180 }} initialValue="no">
              <Select
                options={[
                  { value: 'no', label: '不需要' },
                  { value: 'coordinate', label: '需要协调' },
                  { value: 'decision', label: '需要决策' },
                  { value: 'resource', label: '需要资源' },
                ]}
              />
            </Form.Item>
            <Form.Item name="help_target" label="求助对象" style={{ flex: 1, minWidth: 220 }}>
              <Input placeholder="如 基础平台团队 / 后端负责人" />
            </Form.Item>
          </Space>

          <Form.Item name="help_request" label="求助内容">
            <Input.TextArea rows={2} placeholder="具体希望对方帮助完成什么" />
          </Form.Item>

          <Form.List name="contributors">
            {(fields, { add, remove }) => (
              <Form.Item label="投入明细">
                <Space direction="vertical" size={8} style={{ display: 'flex' }}>
                  {fields.map(field => (
                    <Space key={field.key} align="start" wrap>
                      <Form.Item
                        {...field}
                        name={[field.name, 'person_id']}
                        rules={[{ required: true, message: '请选择人员' }]}
                        style={{ width: 180, marginBottom: 0 }}
                      >
                        <Select
                          showSearch
                          placeholder="投入人员"
                          options={persons.map(person => ({ value: person.id, label: person.name }))}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'role']}
                        initialValue="support"
                        style={{ width: 120, marginBottom: 0 }}
                      >
                        <Select
                          options={Object.entries(contributorRoleLabels).map(([value, label]) => ({ value, label }))}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'investment_ratio']}
                        rules={[{ required: true, message: '请输入占比' }]}
                        style={{ width: 140, marginBottom: 0 }}
                      >
                        <InputNumber min={0} max={100} addonAfter="%" style={{ width: '100%' }} />
                      </Form.Item>
                      <Button icon={<DeleteOutlined />} onClick={() => remove(field.name)} />
                    </Space>
                  ))}
                  <Button
                    type="dashed"
                    icon={<PlusOutlined />}
                    onClick={() => add({ role: fields.length === 0 ? 'owner' : 'support', investment_ratio: 0 })}
                  >
                    添加投入人员
                  </Button>
                </Space>
              </Form.Item>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal
        title="列设置"
        open={columnModalOpen}
        onCancel={() => setColumnModalOpen(false)}
        footer={<Button onClick={() => setColumnModalOpen(false)}>关闭</Button>}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {columnOrder.map((key, index) => {
            const column = columnMap[key as keyof typeof columnMap]
            if (!column) return null
            return (
              <div
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  border: '1px solid #f0f0f0',
                  padding: '8px 12px',
                  borderRadius: 6,
                }}
              >
                <Checkbox
                  checked={visibleColumnKeys.includes(key)}
                  onChange={event => {
                    setVisibleColumnKeys(prev => (
                      event.target.checked
                        ? [...prev, key]
                        : prev.filter(item => item !== key)
                    ))
                  }}
                >
                  {column.title as string}
                </Checkbox>
                <Space>
                  <Button
                    icon={<ArrowUpOutlined />}
                    size="small"
                    disabled={index === 0}
                    onClick={() => setColumnOrder(prev => moveItem(prev, key, -1))}
                  />
                  <Button
                    icon={<ArrowDownOutlined />}
                    size="small"
                    disabled={index === columnOrder.length - 1}
                    onClick={() => setColumnOrder(prev => moveItem(prev, key, 1))}
                  />
                </Space>
              </div>
            )
          })}
        </Space>
      </Modal>

      <Modal
        title={`批量修改${batchField === 'status' ? '状态' : batchField === 'priority' ? '优先级' : batchField === 'project' ? '项目' : batchField === 'target_version' ? '目标版本' : batchField === 'assignee_id' ? '责任人' : ''}`}
        open={batchModalOpen}
        onOk={handleBatchUpdate}
        onCancel={() => { setBatchModalOpen(false); setBatchField(''); batchForm.resetFields() }}
        width={400}
        destroyOnClose
      >
        <Form form={batchForm} layout="vertical">
          <Form.Item label="新值" required>
            {batchField === 'status' && (
              <Select
                placeholder="选择状态"
                onChange={v => setBatchValue(v)}
                options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))}
              />
            )}
            {batchField === 'priority' && (
              <Select
                placeholder="选择优先级"
                onChange={v => setBatchValue(v)}
                options={Object.entries(priorityLabels).map(([value, config]) => ({ value, label: config.label }))}
              />
            )}
            {batchField === 'project' && (
              <Select
                placeholder="选择或输入项目"
                showSearch
                allowClear
                onChange={v => setBatchValue(v)}
                options={projectOptions}
              />
            )}
            {batchField === 'target_version' && (
              <Select
                placeholder="选择或输入版本"
                showSearch
                allowClear
                onChange={v => setBatchValue(v)}
                options={targetVersionOptions}
              />
            )}
            {batchField === 'assignee_id' && (
              <Select
                placeholder="选择责任人"
                showSearch
                onChange={v => setBatchValue(v)}
                options={persons.map(person => ({ value: person.id, label: person.name }))}
              />
            )}
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={`变更历史 - ${auditTaskTitle}`}
        open={auditDrawerOpen}
        onClose={() => setAuditDrawerOpen(false)}
        width={500}
      >
        {auditLogs.length === 0 ? (
          <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>暂无变更记录</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {auditLogs.map((log: any) => (
              <div key={log.id} style={{ borderLeft: '3px solid #1890ff', paddingLeft: 12 }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>
                  {log.created_at} | {log.action}
                </div>
                <div>
                  {Object.entries(log.changes).map(([field, change]: [string, any]) => (
                    <div key={field} style={{ fontSize: 13 }}>
                      <span style={{ fontWeight: 500 }}>{field}</span>:{' '}
                      <span style={{ color: '#ff4d4f', textDecoration: 'line-through' }}>
                        {JSON.stringify(change.old)}
                      </span>
                      {' → '}
                      <span style={{ color: '#52c41a' }}>
                        {JSON.stringify(change.new)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  )

  return (
    <Tabs
      activeKey={activeTab}
      onChange={handleTabChange}
      items={[
        { key: 'list', label: '事项列表', children: listContent },
        { key: 'insight', label: '事项透视', children: <TaskInsight /> },
        { key: 'timeline', label: '时间透视', children: <Timeline /> },
      ]}
    />
  )
}
