import { useEffect, useState } from 'react'
import {
  Alert,
  Card,
  Col,
  Row,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
} from 'antd'
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  PauseCircleOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { fetchActionItems, fetchDashboardSummary, fetchPersons } from '../api'
import type { ActionItems, DashboardSummary, Person, Task } from '../types'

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

function ActionTable({
  tasks,
  personMap,
  showDaysOverdue,
}: {
  tasks: Task[]
  personMap: Record<string, string>
  showDaysOverdue?: boolean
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
  const [loading, setLoading] = useState(true)
  const [personMap, setPersonMap] = useState<Record<string, string>>({})
  const navigate = useNavigate()

  useEffect(() => {
    async function load() {
      try {
        const [s, a, personList] = await Promise.all([
          fetchDashboardSummary(),
          fetchActionItems(),
          fetchPersons(),
        ])
        setSummary(s)
        setActionItems(a)
        setPersonMap(Object.fromEntries(personList.map((p: Person) => [p.id, p.name])))
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (!summary || !actionItems) return <div>加载失败</div>

  const hasActions = actionItems.overdue.length + actionItems.blocked.length +
    actionItems.needs_pm.length + actionItems.no_next_step.length + actionItems.stale.length > 0

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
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
              children: <ActionTable tasks={actionItems.overdue} personMap={personMap} showDaysOverdue />,
            },
            {
              key: 'blocked',
              label: `阻塞 (${actionItems.blocked.length})`,
              children: <ActionTable tasks={actionItems.blocked} personMap={personMap} />,
            },
            {
              key: 'needs_pm',
              label: `需PM介入 (${actionItems.needs_pm.length})`,
              children: <ActionTable tasks={actionItems.needs_pm} personMap={personMap} />,
            },
            {
              key: 'no_next_step',
              label: `无下一步 (${actionItems.no_next_step.length})`,
              children: <ActionTable tasks={actionItems.no_next_step} personMap={personMap} />,
            },
            {
              key: 'stale',
              label: `停滞 (${actionItems.stale.length})`,
              children: <ActionTable tasks={actionItems.stale} personMap={personMap} />,
            },
          ]}
        />
      </Card>
    </Space>
  )
}
