import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd'
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  PauseCircleOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { createTask, fetchActionItems, fetchDashboardSummary, fetchMeetingView, fetchPersons, fetchProjectSummary, fetchWorkbench, updateTask } from '../api'
import type { ActionItems, DashboardSummary, MeetingViewData, Person, ProjectSummary, Task, TaskCategory, TaskPriority, WorkbenchData } from '../types'

const { Text } = Typography

const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: '待处理', color: 'default' },
  in_progress: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  blocked: { label: '阻塞', color: 'error' },
  cancelled: { label: '已取消', color: 'default' },
}

const priorityLabels: Record<string, { label: string; color: string }> = {
  critical: { label: '紧急', color: 'red' },
  high: { label: '高', color: 'orange' },
  medium: { label: '中', color: 'blue' },
  low: { label: '低', color: 'default' },
}

const categoryLabels: Record<TaskCategory, string> = {
  requirement: '需求',
  bug: '问题单',
  alert: '告警',
  cleanup: '清理',
  other: '其他',
}

const quickPriorityOptions: Array<{ value: TaskPriority; label: string }> = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
]

const projectStatusLabels: Record<ProjectSummary['status'], { label: string; color: string }> = {
  normal: { label: '正常', color: 'success' },
  risk: { label: '风险', color: 'warning' },
  delayed: { label: '延期', color: 'error' },
  done: { label: '完成', color: 'default' },
}

function ActionTable({
  tasks,
  personMap,
  showDaysOverdue,
  onQuickUpdate,
}: {
  tasks: Task[]
  personMap: Record<string, string>
  showDaysOverdue?: boolean
  onQuickUpdate: (task: Task) => void
}) {
  const today = new Date().toISOString().slice(0, 10)

  const columns = [
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      width: 240,
      ellipsis: true,
      render: (_: string, task: Task) => (
        <div>
          <div style={{ fontWeight: 500 }}>{task.title}</div>
          <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <Tag color={statusLabels[task.status]?.color}>{statusLabels[task.status]?.label}</Tag>
            <Tag color={priorityLabels[task.priority]?.color}>{priorityLabels[task.priority]?.label}</Tag>
            {task.project && <Tag color="cyan">{task.project}</Tag>}
          </div>
        </div>
      ),
    },
    {
      title: '责任人',
      dataIndex: 'assignee_id',
      key: 'assignee',
      width: 100,
      render: (value: string | null) => value ? personMap[value] || value : <Tag color="red">未分配</Tag>,
    },
    {
      title: '交付日期',
      dataIndex: 'delivery_date',
      key: 'delivery_date',
      width: 110,
      render: (value: string | null) => value || '-',
    },
    ...(showDaysOverdue
      ? [{
          title: '逾期天数',
          key: 'days_overdue',
          width: 90,
          render: (_: unknown, task: Task) => {
            if (!task.delivery_date) return '-'
            const days = Math.ceil((new Date(today).getTime() - new Date(task.delivery_date).getTime()) / 86400000)
            return <span style={{ color: days > 0 ? '#ff4d4f' : '#52c41a', fontWeight: 600 }}>{days > 0 ? `${days}天` : '-'}</span>
          },
        }]
      : []),
    {
      title: '下一步',
      dataIndex: 'next_step',
      key: 'next_step',
      width: 200,
      ellipsis: true,
      render: (value: string | null) => value || <span style={{ color: '#fa8c16' }}>未填写</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      render: (_: unknown, task: Task) => (
        <Button type="link" style={{ padding: 0 }} onClick={() => onQuickUpdate(task)}>
          快速更新
        </Button>
      ),
    },
  ]

  return (
    <Table
      rowKey="id"
      size="small"
      columns={columns}
      dataSource={tasks}
      pagination={tasks.length > 8 ? { pageSize: 8 } : false}
      scroll={{ x: 740 }}
      locale={{ emptyText: '暂无此类事项' }}
    />
  )
}

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [actionItems, setActionItems] = useState<ActionItems | null>(null)
  const [workbench, setWorkbench] = useState<WorkbenchData | null>(null)
  const [meetingView, setMeetingView] = useState<MeetingViewData | null>(null)
  const [projectSummary, setProjectSummary] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [savingQuickTask, setSavingQuickTask] = useState(false)
  const [savingQuickUpdate, setSavingQuickUpdate] = useState(false)
  const [persons, setPersons] = useState<Person[]>([])
  const [personMap, setPersonMap] = useState<Record<string, string>>({})
  const [quickForm] = Form.useForm()
  const [quickUpdateForm] = Form.useForm()
  const [quickUpdateTask, setQuickUpdateTask] = useState<Task | null>(null)
  const [quickUpdateOpen, setQuickUpdateOpen] = useState(false)
  const navigate = useNavigate()

  const load = async () => {
    try {
      const [s, a, w, meeting, projects, personList] = await Promise.all([
        fetchDashboardSummary(),
        fetchActionItems(),
        fetchWorkbench(),
        fetchMeetingView(),
        fetchProjectSummary(),
        fetchPersons(),
      ])
      setSummary(s)
      setActionItems(a)
      setWorkbench(w)
      setMeetingView(meeting)
      setProjectSummary(projects)
      setPersons(personList)
      setPersonMap(Object.fromEntries(personList.map((p: Person) => [p.id, p.name])))
    } catch (e) {
      console.error(e)
      message.error('看板数据加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleQuickCreate = async () => {
    const values = await quickForm.validateFields()
    const assigneeId = values.assignee_id || null
    setSavingQuickTask(true)
    try {
      await createTask({
        title: values.title.trim(),
        category: values.category,
        priority: values.priority,
        project: values.project?.trim() || null,
        next_step: values.next_step?.trim() || null,
        assignee_id: assigneeId,
        contributors: assigneeId
          ? [{ person_id: assigneeId, investment_ratio: 100, role: 'owner' }]
          : [],
      })
      message.success('已快速添加事项')
      quickForm.resetFields()
      quickForm.setFieldsValue({ category: 'other', priority: 'medium' })
      await load()
    } catch (error: any) {
      message.error(error.message)
    } finally {
      setSavingQuickTask(false)
    }
  }

  const openQuickUpdate = (task: Task) => {
    setQuickUpdateTask(task)
    quickUpdateForm.setFieldsValue({
      status: task.status,
      progress: task.progress,
      next_step: task.next_step || undefined,
      needs_pm_help: task.needs_pm_help || 'no',
      help_target: task.help_target || undefined,
      help_request: task.help_request || undefined,
    })
    setQuickUpdateOpen(true)
  }

  const handleQuickUpdate = async () => {
    if (!quickUpdateTask) return
    const values = await quickUpdateForm.validateFields()
    setSavingQuickUpdate(true)
    try {
      await updateTask(quickUpdateTask.id, {
        status: values.status,
        progress: values.progress,
        next_step: values.next_step?.trim() || null,
        needs_pm_help: values.needs_pm_help,
        help_target: values.help_target?.trim() || null,
        help_request: values.help_request?.trim() || null,
      })
      message.success('事项已更新')
      setQuickUpdateOpen(false)
      setQuickUpdateTask(null)
      await load()
    } catch (error: any) {
      message.error(error.message)
    } finally {
      setSavingQuickUpdate(false)
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (!summary || !actionItems || !workbench || !meetingView) return <div>加载失败</div>

  const hasActions = actionItems.overdue.length + actionItems.blocked.length +
    actionItems.needs_pm.length + actionItems.no_next_step.length + actionItems.stale.length > 0

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Card
        size="small"
        title="快速录入"
        extra={<Button type="link" onClick={() => navigate('/tasks')}>完整编辑</Button>}
      >
        <Form
          form={quickForm}
          layout="vertical"
          initialValues={{ category: 'other', priority: 'medium' }}
          onFinish={handleQuickCreate}
        >
          <Row gutter={[12, 0]}>
            <Col xs={24} lg={10}>
              <Form.Item
                name="title"
                label="标题"
                rules={[{ required: true, message: '请输入标题' }]}
              >
                <Input
                  placeholder="直接记一条需求、问题或待办"
                  onPressEnter={() => quickForm.submit()}
                />
              </Form.Item>
            </Col>
            <Col xs={12} md={8} lg={4}>
              <Form.Item name="category" label="分类">
                <Select options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))} />
              </Form.Item>
            </Col>
            <Col xs={12} md={8} lg={4}>
              <Form.Item name="priority" label="优先级">
                <Select options={quickPriorityOptions} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8} lg={6}>
              <Form.Item name="assignee_id" label="责任人">
                <Select
                  allowClear
                  showSearch
                  placeholder="先不指定也可以"
                  options={persons.map(person => ({ value: person.id, label: person.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12} lg={8}>
              <Form.Item name="project" label="项目">
                <Input placeholder="可选，方便后面归类" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12} lg={12}>
              <Form.Item name="next_step" label="下一步">
                <Input placeholder="可选，顺手记下下一步动作" />
              </Form.Item>
            </Col>
            <Col xs={24} lg={4}>
              <Form.Item label=" ">
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  htmlType="submit"
                  loading={savingQuickTask}
                  style={{ width: '100%' }}
                >
                  快速添加
                </Button>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Card>

      <Alert
        type={hasActions ? 'warning' : 'success'}
        showIcon
        icon={hasActions ? <ThunderboltOutlined /> : <CheckCircleOutlined />}
        message={hasActions ? '你有待处理的事项' : '一切正常'}
        description={
          hasActions
            ? `逾期 ${actionItems.overdue.length} 项 / 阻塞 ${actionItems.blocked.length} 项 / 需PM介入 ${actionItems.needs_pm.length} 项 / 无下一步 ${actionItems.no_next_step.length} 项 / 停滞 ${actionItems.stale.length} 项`
            : '当前没有需要立即关注的事项'
        }
      />

      <Row gutter={[12, 12]}>
        <Col xs={24} xl={14}>
          <Card
            size="small"
            title="本周重点事项"
            extra={<Button type="link" onClick={() => navigate('/tasks?priority=high')}>查看事项池</Button>}
          >
            <Table
              rowKey="id"
              size="small"
              columns={[
                {
                  title: '标题',
                  dataIndex: 'title',
                  key: 'title',
                  render: (_: string, task: Task) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>{task.title}</div>
                      <Space size={4} wrap style={{ marginTop: 4 }}>
                        <Tag color={priorityLabels[task.priority]?.color}>{priorityLabels[task.priority]?.label}</Tag>
                        <Tag color={statusLabels[task.status]?.color}>{statusLabels[task.status]?.label}</Tag>
                        {task.project && <Tag color="cyan">{task.project}</Tag>}
                      </Space>
                    </div>
                  ),
                },
                {
                  title: '责任人',
                  dataIndex: 'assignee_id',
                  key: 'assignee_id',
                  width: 110,
                  render: (value: string | null) => value ? personMap[value] || value : <Text type="secondary">未分配</Text>,
                },
                {
                  title: '交付',
                  dataIndex: 'delivery_date',
                  key: 'delivery_date',
                  width: 110,
                  render: (value: string | null) => value || '-',
                },
                {
                  title: '操作',
                  key: 'action',
                  width: 90,
                  render: (_: unknown, task: Task) => (
                    <Button type="link" style={{ padding: 0 }} onClick={() => openQuickUpdate(task)}>
                      快速更新
                    </Button>
                  ),
                },
              ]}
              dataSource={workbench.spotlight_tasks}
              pagination={false}
              locale={{ emptyText: '暂无重点事项' }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card
            size="small"
            title="即将到期"
            extra={<Button type="link" onClick={() => navigate('/tasks')}>查看全部</Button>}
          >
            <Table
              rowKey="id"
              size="small"
              columns={[
                {
                  title: '标题',
                  dataIndex: 'title',
                  key: 'title',
                  render: (_: string, task: Task) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>{task.title}</div>
                      <Space size={4} wrap style={{ marginTop: 4 }}>
                        <Tag color={priorityLabels[task.priority]?.color}>{priorityLabels[task.priority]?.label}</Tag>
                        {task.project && <Tag color="cyan">{task.project}</Tag>}
                      </Space>
                    </div>
                  ),
                },
                {
                  title: '截止',
                  dataIndex: 'delivery_date',
                  key: 'delivery_date',
                  width: 110,
                  render: (value: string | null) => value || '-',
                },
                {
                  title: '操作',
                  key: 'action',
                  width: 90,
                  render: (_: unknown, task: Task) => (
                    <Button type="link" style={{ padding: 0 }} onClick={() => openQuickUpdate(task)}>
                      快速更新
                    </Button>
                  ),
                },
              ]}
              dataSource={workbench.due_soon}
              pagination={false}
              locale={{ emptyText: '未来 7 天内暂无到期事项' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Statistics Row */}
      <Row gutter={[12, 12]}>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable onClick={() => navigate('/tasks')}>
            <Statistic title="总事项" value={summary.total_tasks} valueStyle={{ fontSize: 24 }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable>
            <Statistic title="逾期" value={actionItems.overdue.length} valueStyle={{ color: '#ff4d4f', fontSize: 24 }} prefix={<ClockCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable>
            <Statistic title="阻塞" value={actionItems.blocked.length} valueStyle={{ color: '#722ed1', fontSize: 24 }} prefix={<PauseCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable>
            <Statistic title="需PM介入" value={actionItems.needs_pm.length} valueStyle={{ color: '#fa8c16', fontSize: 24 }} prefix={<ExclamationCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable>
            <Statistic title="已完成" value={summary.completed} valueStyle={{ color: '#52c41a', fontSize: 24 }} prefix={<CheckCircleOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small" hoverable>
            <Statistic title="预警项目" value={actionItems.project_alerts.length} valueStyle={{ color: '#eb2f96', fontSize: 24 }} prefix={<WarningOutlined />} />
          </Card>
        </Col>
      </Row>

      <Card
        size="small"
        title="项目概览"
        extra={<Button type="link" onClick={() => navigate('/tasks')}>按事项继续处理</Button>}
      >
        <Table
          rowKey="name"
          size="small"
          columns={[
            {
              title: '项目',
              dataIndex: 'name',
              key: 'name',
              width: 180,
              render: (value: string) => (
                <Button type="link" style={{ padding: 0 }} onClick={() => navigate(`/tasks?project=${encodeURIComponent(value)}`)}>
                  {value}
                </Button>
              ),
            },
            {
              title: '状态',
              dataIndex: 'status',
              key: 'status',
              width: 90,
              render: (value: ProjectSummary['status']) => {
                const config = projectStatusLabels[value]
                return <Tag color={config.color}>{config.label}</Tag>
              },
            },
            {
              title: '当前重点',
              dataIndex: 'focus_task_title',
              key: 'focus_task_title',
              ellipsis: true,
              render: (value: string | null) => value || <Text type="secondary">暂无进行中事项</Text>,
            },
            {
              title: '进行中',
              dataIndex: 'in_progress',
              key: 'in_progress',
              width: 80,
            },
            {
              title: '阻塞',
              dataIndex: 'blocked',
              key: 'blocked',
              width: 80,
              render: (value: number) => value > 0 ? <Text style={{ color: '#722ed1', fontWeight: 600 }}>{value}</Text> : 0,
            },
            {
              title: '逾期',
              dataIndex: 'overdue',
              key: 'overdue',
              width: 80,
              render: (value: number) => value > 0 ? <Text style={{ color: '#ff4d4f', fontWeight: 600 }}>{value}</Text> : 0,
            },
            {
              title: '需PM',
              dataIndex: 'needs_pm',
              key: 'needs_pm',
              width: 90,
              render: (value: number) => value > 0 ? <Text style={{ color: '#fa8c16', fontWeight: 600 }}>{value}</Text> : 0,
            },
            {
              title: '下一交付',
              dataIndex: 'next_due_date',
              key: 'next_due_date',
              width: 110,
              render: (value: string | null) => value || '-',
            },
          ]}
          dataSource={projectSummary}
          pagination={projectSummary.length > 8 ? { pageSize: 8 } : false}
          scroll={{ x: 980 }}
          locale={{ emptyText: '暂无项目数据' }}
        />
      </Card>

      {/* Project Alert Bar */}
      {actionItems.project_alerts.length > 0 && (
        <Card title="项目预警" size="small">
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {actionItems.project_alerts.map(alert => (
              <Card
                key={alert.name}
                size="small"
                hoverable
                style={{ minWidth: 180, borderLeft: '3px solid #ff4d4f', cursor: 'pointer' }}
                onClick={() => navigate(`/tasks?project=${encodeURIComponent(alert.name)}`)}
              >
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{alert.name}</div>
                <Space size={12}>
                  {alert.overdue > 0 && <Tag color="red">逾期 {alert.overdue}</Tag>}
                  {alert.blocked > 0 && <Tag color="purple">阻塞 {alert.blocked}</Tag>}
                  {alert.needs_pm > 0 && <Tag color="orange">需PM {alert.needs_pm}</Tag>}
                </Space>
              </Card>
            ))}
          </div>
        </Card>
      )}

      {/* Action Tabs */}
      <Card title="待办事项" size="small">
        <Tabs
          items={[
            {
              key: 'overdue',
              label: `逾期 (${actionItems.overdue.length})`,
              children: <ActionTable tasks={actionItems.overdue} personMap={personMap} showDaysOverdue onQuickUpdate={openQuickUpdate} />,
            },
            {
              key: 'blocked',
              label: `阻塞 (${actionItems.blocked.length})`,
              children: <ActionTable tasks={actionItems.blocked} personMap={personMap} onQuickUpdate={openQuickUpdate} />,
            },
            {
              key: 'needs_pm',
              label: `需PM介入 (${actionItems.needs_pm.length})`,
              children: <ActionTable tasks={actionItems.needs_pm} personMap={personMap} onQuickUpdate={openQuickUpdate} />,
            },
            {
              key: 'no_next_step',
              label: `无下一步 (${actionItems.no_next_step.length})`,
              children: <ActionTable tasks={actionItems.no_next_step} personMap={personMap} onQuickUpdate={openQuickUpdate} />,
            },
            {
              key: 'stale',
              label: `停滞 (${actionItems.stale.length})`,
              children: <ActionTable tasks={actionItems.stale} personMap={personMap} onQuickUpdate={openQuickUpdate} />,
            },
          ]}
        />
      </Card>

      <Card title="例会视图" size="small">
        <Tabs
          items={[
            {
              key: 'meeting-projects',
              label: '按项目',
              children: (
                <Table
                  rowKey="name"
                  size="small"
                  columns={[
                    {
                      title: '项目',
                      dataIndex: 'name',
                      key: 'name',
                      width: 180,
                      render: (value: string) => (
                        <Button type="link" style={{ padding: 0 }} onClick={() => navigate(`/tasks?project=${encodeURIComponent(value)}`)}>
                          {value}
                        </Button>
                      ),
                    },
                    {
                      title: '状态',
                      dataIndex: 'status',
                      key: 'status',
                      width: 90,
                      render: (value: ProjectSummary['status']) => {
                        const config = projectStatusLabels[value]
                        return <Tag color={config.color}>{config.label}</Tag>
                      },
                    },
                    {
                      title: '当前重点',
                      dataIndex: 'focus_task_title',
                      key: 'focus_task_title',
                      ellipsis: true,
                      render: (value: string | null) => value || <Text type="secondary">暂无重点事项</Text>,
                    },
                    {
                      title: '阻塞/逾期/需PM',
                      key: 'risk_counts',
                      width: 170,
                      render: (_: unknown, record: ProjectSummary) => (
                        <Space size={4} wrap>
                          {record.blocked > 0 && <Tag color="purple">阻塞 {record.blocked}</Tag>}
                          {record.overdue > 0 && <Tag color="red">逾期 {record.overdue}</Tag>}
                          {record.needs_pm > 0 && <Tag color="orange">需PM {record.needs_pm}</Tag>}
                          {record.blocked === 0 && record.overdue === 0 && record.needs_pm === 0 && <Tag>正常</Tag>}
                        </Space>
                      ),
                    },
                  ]}
                  dataSource={meetingView.project_review}
                  pagination={meetingView.project_review.length > 8 ? { pageSize: 8 } : false}
                  scroll={{ x: 860 }}
                  locale={{ emptyText: '暂无可过会项目' }}
                />
              ),
            },
            {
              key: 'meeting-persons',
              label: '按人',
              children: (
                <Table
                  rowKey="person_id"
                  size="small"
                  columns={[
                    {
                      title: '人员',
                      dataIndex: 'person_name',
                      key: 'person_name',
                      width: 140,
                      render: (value: string, record: MeetingViewData['person_focus'][number]) => (
                        <div>
                          <div style={{ fontWeight: 500 }}>{value}</div>
                          {record.resource_team && <Text type="secondary">{record.resource_team}</Text>}
                        </div>
                      ),
                    },
                    {
                      title: '当前重点事项',
                      dataIndex: 'focus_task_title',
                      key: 'focus_task_title',
                      ellipsis: true,
                      render: (value: string, record: MeetingViewData['person_focus'][number]) => (
                        <div>
                          <div>{value}</div>
                          <Space size={4} wrap style={{ marginTop: 4 }}>
                            <Tag color={statusLabels[record.focus_task_status]?.color}>{statusLabels[record.focus_task_status]?.label}</Tag>
                            {record.focus_task_project && <Tag color="cyan">{record.focus_task_project}</Tag>}
                          </Space>
                        </div>
                      ),
                    },
                    {
                      title: '当前负荷',
                      key: 'counts',
                      width: 180,
                      render: (_: unknown, record: MeetingViewData['person_focus'][number]) => (
                        <Space size={4} wrap>
                          <Tag>进行中 {record.active_count}</Tag>
                          {record.blocked_count > 0 && <Tag color="purple">阻塞 {record.blocked_count}</Tag>}
                          {record.high_priority_count > 0 && <Tag color="red">高优 {record.high_priority_count}</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: '下一步',
                      dataIndex: 'focus_task_next_step',
                      key: 'focus_task_next_step',
                      ellipsis: true,
                      render: (value: string | null) => value || <Text type="secondary">待补充</Text>,
                    },
                  ]}
                  dataSource={meetingView.person_focus}
                  pagination={meetingView.person_focus.length > 8 ? { pageSize: 8 } : false}
                  scroll={{ x: 980 }}
                  locale={{ emptyText: '暂无人员重点事项' }}
                />
              ),
            },
            {
              key: 'meeting-discussions',
              label: '需讨论事项',
              children: (
                <ActionTable
                  tasks={meetingView.discussion_tasks}
                  personMap={personMap}
                  onQuickUpdate={openQuickUpdate}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={quickUpdateTask ? `快速更新 - ${quickUpdateTask.title}` : '快速更新'}
        open={quickUpdateOpen}
        onOk={handleQuickUpdate}
        okText="保存更新"
        confirmLoading={savingQuickUpdate}
        onCancel={() => {
          setQuickUpdateOpen(false)
          setQuickUpdateTask(null)
        }}
        width={560}
        destroyOnClose
      >
        <Form form={quickUpdateForm} layout="vertical" initialValues={{ needs_pm_help: 'no' }}>
          <Row gutter={12}>
            <Col xs={24} sm={10}>
              <Form.Item name="status" label="状态">
                <Select options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="progress" label="进度(%)">
                <InputNumber min={0} max={100} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="next_step" label="下一步">
            <Input placeholder="一句话写清楚接下来做什么" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={10}>
              <Form.Item name="needs_pm_help" label="是否需要PM介入">
                <Select
                  options={[
                    { value: 'no', label: '不需要' },
                    { value: 'coordinate', label: '需要协调' },
                    { value: 'decision', label: '需要决策' },
                    { value: 'resource', label: '需要资源' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="help_target" label="需要谁帮助">
                <Input placeholder="如 PM / 后端负责人 / 外部团队" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="help_request" label="风险或说明">
            <Input.TextArea rows={3} placeholder="用一句话说明当前卡点、风险或需要推动的内容" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}
