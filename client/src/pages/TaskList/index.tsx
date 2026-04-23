import { useEffect, useState } from 'react'
import { Table, Button, Space, Input, Select, DatePicker, Modal, Form, InputNumber, Tag, Progress, message, Radio } from 'antd'
import { PlusOutlined, SearchOutlined, ReloadOutlined, DownloadOutlined, GroupOutlined } from '@ant-design/icons'
import { fetchTasks, createTask, updateTask, deleteTask, fetchPersons, fetchSources, getExportUrl } from '../../api'
import type { Task, Person, Source, TaskCategory, TaskStatus, TaskPriority, TaskDifficulty } from '../../types'
import dayjs from 'dayjs'

const categoryLabels: Record<TaskCategory, string> = {
  requirement: '需求', bug: '问题单', alert: '告警', cleanup: '清理', other: '其他',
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
  easy: '简单', medium: '中等', hard: '困难', unknown: '未知',
}
const pmHelpLabels: Record<string, { label: string; color: string }> = {
  no: { label: '不需要', color: 'default' },
  coordinate: { label: '需要协调', color: 'orange' },
  decision: { label: '需要决策', color: 'red' },
  resource: { label: '需要资源', color: 'purple' },
}

export default function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [form] = Form.useForm()
  const [groupBy, setGroupBy] = useState<string>('none')

  // Filters
  const [filterStatus, setFilterStatus] = useState<string | undefined>()
  const [filterCategory, setFilterCategory] = useState<string | undefined>()
  const [filterAssignee, setFilterAssignee] = useState<string | undefined>()
  const [filterSearch, setFilterSearch] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {}
      if (filterStatus) params.status = filterStatus
      if (filterCategory) params.category = filterCategory
      if (filterAssignee) params.assignee_id = filterAssignee
      if (filterSearch) params.search = filterSearch
      const [t, p, s] = await Promise.all([
        fetchTasks(Object.keys(params).length ? params : undefined),
        persons.length ? Promise.resolve(persons) : fetchPersons(),
        sources.length ? Promise.resolve(sources) : fetchSources(),
      ])
      setTasks(t)
      if (!persons.length) setPersons(p)
      if (!sources.length) setSources(s)
    } catch (e: any) {
      message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditTask(null)
    form.resetFields()
    form.setFieldsValue({ status: 'pending', priority: 'medium', difficulty: 'unknown', progress: 0 })
    setModalOpen(true)
  }

  const openEdit = (task: Task) => {
    setEditTask(task)
    form.setFieldsValue({
      ...task,
      delivery_date: task.delivery_date ? dayjs(task.delivery_date) : undefined,
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    const values = await form.validateFields()
    const data = {
      ...values,
      delivery_date: values.delivery_date ? values.delivery_date.format('YYYY-MM-DD') : null,
      tags: values.tags || [],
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
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteTask(id)
      message.success('删除成功')
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const personMap = Object.fromEntries(persons.map(p => [p.id, p.name]))
  const sourceMap = Object.fromEntries(sources.map(s => [s.id, s.name]))

  const columns = [
    { title: '标题', dataIndex: 'title', key: 'title', width: 200, ellipsis: true },
    { title: '来源', dataIndex: 'source_id', key: 'source', width: 100, render: (v: string | null) => v ? sourceMap[v] || v : '-' },
    { title: '分类', dataIndex: 'category', key: 'category', width: 80, render: (v: TaskCategory) => categoryLabels[v] },
    { title: '责任人', dataIndex: 'assignee_id', key: 'assignee', width: 80, render: (v: string | null) => v ? personMap[v] || v : <Tag>未分配</Tag> },
    { title: '投入比', dataIndex: 'investment_ratio', key: 'ratio', width: 70, render: (v: number | null) => v != null ? `${v}%` : '-' },
    { title: '工作量', dataIndex: 'workload_estimate', key: 'workload', width: 70, render: (v: number | null) => v != null ? `${v}人天` : '-' },
    { title: '交付日期', dataIndex: 'delivery_date', key: 'date', width: 110 },
    { title: '进度', dataIndex: 'progress', key: 'progress', width: 120, render: (v: number) => <Progress percent={v} size="small" /> },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 90,
      render: (v: TaskStatus) => { const s = statusLabels[v]; return <Tag color={s.color}>{s.label}</Tag> },
    },
    {
      title: '优先级', dataIndex: 'priority', key: 'priority', width: 80,
      render: (v: TaskPriority) => { const p = priorityLabels[v]; return <Tag color={p.color}>{p.label}</Tag> },
    },
    {
      title: '困难度', dataIndex: 'difficulty', key: 'difficulty', width: 80,
      render: (v: TaskDifficulty) => difficultyLabels[v],
    },
    {
      title: '下一步', dataIndex: 'next_step', key: 'next_step', width: 150, ellipsis: true,
      render: (v: string | null) => v || <span style={{ color: '#ff4d4f' }}>未填写</span>,
    },
    {
      title: 'PM介入', dataIndex: 'needs_pm_help', key: 'pm', width: 100,
      render: (v: string) => {
        const cfg = pmHelpLabels[v] || pmHelpLabels.no
        return v && v !== 'no' ? <Tag color={cfg.color}>{cfg.label}</Tag> : '-'
      },
    },
    {
      title: '操作', key: 'action', width: 120, fixed: 'right' as const,
      render: (_: unknown, record: Task) => (
        <Space>
          <a onClick={() => openEdit(record)}>编辑</a>
          <a onClick={() => { Modal.confirm({ title: '确认删除？', onOk: () => handleDelete(record.id) }) }} style={{ color: 'red' }}>删除</a>
        </Space>
      ),
    },
  ]

  // GroupBy logic
  const getGroupValue = (task: Task, field: string): string => {
    if (field === 'category') return categoryLabels[task.category] || task.category
    if (field === 'status') return statusLabels[task.status]?.label || task.status
    if (field === 'priority') return priorityLabels[task.priority]?.label || task.priority
    if (field === 'assignee_id') return task.assignee_id ? personMap[task.assignee_id] || '未知' : '未分配'
    if (field === 'source_id') return task.source_id ? sourceMap[task.source_id] || '未知' : '无来源'
    if (field === 'difficulty') return difficultyLabels[task.difficulty] || task.difficulty
    return '其他'
  }

  const groupedData = () => {
    if (groupBy === 'none') return null
    const groups: Record<string, Task[]> = {}
    for (const t of tasks) {
      const key = getGroupValue(t, groupBy)
      if (!groups[key]) groups[key] = []
      groups[key].push(t)
    }
    return groups
  }

  const groups = groupedData()

  // Export
  const handleExport = () => {
    const params: Record<string, string> = {}
    if (filterStatus) params.status = filterStatus
    if (filterCategory) params.category = filterCategory
    if (filterAssignee) params.assignee_id = filterAssignee
    window.open(getExportUrl(params), '_blank')
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Input
          placeholder="搜索标题/描述" prefix={<SearchOutlined />}
          value={filterSearch} onChange={e => setFilterSearch(e.target.value)}
          onPressEnter={load} style={{ width: 200 }}
        />
        <Select placeholder="状态" allowClear value={filterStatus} onChange={v => { setFilterStatus(v); setTimeout(load, 0) }}
          style={{ width: 120 }} options={Object.entries(statusLabels).map(([k, v]) => ({ value: k, label: v.label }))} />
        <Select placeholder="分类" allowClear value={filterCategory} onChange={v => { setFilterCategory(v); setTimeout(load, 0) }}
          style={{ width: 120 }} options={Object.entries(categoryLabels).map(([k, v]) => ({ value: k, label: v }))} />
        <Select placeholder="责任人" allowClear value={filterAssignee} onChange={v => { setFilterAssignee(v); setTimeout(load, 0) }}
          style={{ width: 120 }} options={persons.map(p => ({ value: p.id, label: p.name }))} />
        <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增事项</Button>
        </div>
      </div>

      {/* GroupBy bar */}
      <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
        <GroupOutlined style={{ color: '#666' }} />
        <span style={{ fontSize: 13, color: '#666' }}>分组：</span>
        <Radio.Group value={groupBy} onChange={e => setGroupBy(e.target.value)} size="small">
          <Radio.Button value="none">无</Radio.Button>
          <Radio.Button value="status">状态</Radio.Button>
          <Radio.Button value="category">分类</Radio.Button>
          <Radio.Button value="assignee_id">责任人</Radio.Button>
          <Radio.Button value="priority">优先级</Radio.Button>
          <Radio.Button value="source_id">来源</Radio.Button>
        </Radio.Group>
        <span style={{ fontSize: 13, color: '#999', marginLeft: 8 }}>共 {tasks.length} 条</span>
      </div>

      {groups ? (
        // Grouped view
        <div>
          {Object.entries(groups).map(([groupName, groupTasks]) => (
            <div key={groupName} style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 14, padding: '8px 12px', background: '#fafafa', borderBottom: '2px solid #1890ff', marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span>{groupName}</span>
                <span style={{ fontWeight: 400, color: '#999' }}>{groupTasks.length} 条</span>
              </div>
              <Table
                rowKey="id"
                columns={columns}
                dataSource={groupTasks}
                loading={loading}
                scroll={{ x: 1300 }}
                pagination={false}
                size="small"
              />
            </div>
          ))}
        </div>
      ) : (
        // Flat table view
        <Table
          rowKey="id"
          columns={columns}
          dataSource={tasks}
          loading={loading}
          scroll={{ x: 1300 }}
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: total => `共 ${total} 条` }}
        />
      )}

      <Modal
        title={editTask ? '编辑事项' : '新增事项'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        width={640}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="category" label="分类" style={{ width: 140 }}>
              <Select options={Object.entries(categoryLabels).map(([k, v]) => ({ value: k, label: v }))} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ width: 140 }}>
              <Select options={Object.entries(statusLabels).map(([k, v]) => ({ value: k, label: v.label }))} />
            </Form.Item>
            <Form.Item name="priority" label="优先级" style={{ width: 140 }}>
              <Select options={Object.entries(priorityLabels).map(([k, v]) => ({ value: k, label: v.label }))} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="difficulty" label="困难度" style={{ width: 140 }}>
              <Select options={Object.entries(difficultyLabels).map(([k, v]) => ({ value: k, label: v }))} />
            </Form.Item>
            <Form.Item name="assignee_id" label="责任人" style={{ width: 140 }}>
              <Select allowClear options={persons.map(p => ({ value: p.id, label: p.name }))} />
            </Form.Item>
            <Form.Item name="investment_ratio" label="投入比(%)" style={{ width: 140 }}>
              <InputNumber min={0} max={100} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="workload_estimate" label="工作量(人天)" style={{ width: 140 }}>
              <InputNumber min={0} />
            </Form.Item>
            <Form.Item name="progress" label="进度(%)" style={{ width: 140 }}>
              <InputNumber min={0} max={100} />
            </Form.Item>
            <Form.Item name="delivery_date" label="交付日期" style={{ width: 180 }}>
              <DatePicker />
            </Form.Item>
          </Space>
          <Form.Item name="difficulty_note" label="困难说明">
            <Input.TextArea rows={2} placeholder="量化描述困难点和所需资源" />
          </Form.Item>
          <Space style={{ width: '100%' }} size={16}>
            <Form.Item name="next_step" label="下一步动作" style={{ flex: 1 }}>
              <Input placeholder="必填：具体下一步要做什么" />
            </Form.Item>
            <Form.Item name="needs_pm_help" label="需要PM介入" style={{ width: 180 }} initialValue="no">
              <Select options={[
                { value: 'no', label: '不需要' },
                { value: 'coordinate', label: '需要协调' },
                { value: 'decision', label: '需要决策' },
                { value: 'resource', label: '需要资源' },
              ]} />
            </Form.Item>
          </Space>
          <Form.Item name="source_id" label="数据来源">
            <Select allowClear options={sources.map(s => ({ value: s.id, label: s.name }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
