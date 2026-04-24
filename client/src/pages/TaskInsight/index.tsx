import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Progress,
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
  AppstoreOutlined,
  ClockCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  UserDeleteOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { fetchPersons, fetchSources, fetchTasks } from '../../api'
import type {
  Person,
  Source,
  Task,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../../types'

const { Text } = Typography

const statusLabels: Record<TaskStatus, { label: string; color: string }> = {
  pending: { label: '待处理', color: 'default' },
  in_progress: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  blocked: { label: '阻塞', color: 'error' },
  cancelled: { label: '已取消', color: 'default' },
}

const categoryLabels: Record<TaskCategory, string> = {
  requirement: '需求',
  bug: '问题单',
  alert: '告警',
  cleanup: '清理',
  other: '其他',
}

const priorityLabels: Record<TaskPriority, { label: string; color: string }> = {
  critical: { label: '紧急', color: 'red' },
  high: { label: '高', color: 'orange' },
  medium: { label: '中', color: 'blue' },
  low: { label: '低', color: 'default' },
}

const pmHelpLabels: Record<string, string> = {
  no: '不需要',
  coordinate: '需要协调',
  decision: '需要决策',
  resource: '需要资源',
}

function isActiveTask(task: Task) {
  return !['completed', 'cancelled'].includes(task.status)
}

function isOverdueTask(task: Task) {
  return !!task.delivery_date && isActiveTask(task) && task.delivery_date < new Date().toISOString().slice(0, 10)
}

function isStaleTask(task: Task) {
  if (task.status !== 'in_progress' || !task.updated_at) return false
  const updatedAt = new Date(task.updated_at)
  return Number.isFinite(updatedAt.getTime()) && Date.now() - updatedAt.getTime() >= 3 * 24 * 60 * 60 * 1000
}

function buildCountMap(items: Task[], getKey: (task: Task) => string) {
  const counts: Record<string, number> = {}
  for (const item of items) {
    const key = getKey(item)
    counts[key] = (counts[key] || 0) + 1
  }
  return counts
}

function buildInvestmentMap(items: Task[], personMap: Record<string, string>) {
  const totals: Record<string, number> = {}
  for (const task of items) {
    if (task.contributors.length) {
      for (const contributor of task.contributors) {
        const key = personMap[contributor.person_id] || contributor.person_id
        totals[key] = (totals[key] || 0) + contributor.investment_ratio
      }
      continue
    }
    const key = personMap[task.assignee_id || ''] || '未分配'
    totals[key] = (totals[key] || 0) + (task.investment_ratio || 0)
  }
  return totals
}

function taskHasPerson(task: Task, personId: string) {
  return task.assignee_id === personId || task.contributors.some(item => item.person_id === personId)
}

function DimensionList({
  title,
  data,
  total,
}: {
  title: string
  data: Array<{ label: string; value: number }>
  total: number
}) {
  return (
    <Card title={title} size="small" style={{ height: '100%' }}>
      {data.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />
      ) : (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {data.map(item => (
            <div key={item.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text>{item.label}</Text>
                <Text type="secondary">{item.value}</Text>
              </div>
              <Progress percent={total ? Math.round((item.value / total) * 100) : 0} showInfo={false} />
            </div>
          ))}
        </Space>
      )}
    </Card>
  )
}

function FocusTable({
  tasks,
  personMap,
  sourceMap,
}: {
  tasks: Task[]
  personMap: Record<string, string>
  sourceMap: Record<string, string>
}) {
  const columns = [
    {
      title: '事项',
      dataIndex: 'title',
      key: 'title',
      render: (_: string, task: Task) => (
        <div>
          <div style={{ fontWeight: 500 }}>{task.title}</div>
          <div style={{ marginTop: 4, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Tag color={statusLabels[task.status].color}>{statusLabels[task.status].label}</Tag>
            <Tag color={priorityLabels[task.priority].color}>{priorityLabels[task.priority].label}</Tag>
            <Tag>{categoryLabels[task.category]}</Tag>
          </div>
        </div>
      ),
    },
    {
      title: '责任人',
      dataIndex: 'assignee_id',
      key: 'assignee',
      width: 120,
      render: (value: string | null) => value ? personMap[value] || value : <Tag color="red">未分配</Tag>,
    },
    {
      title: '来源',
      dataIndex: 'source_id',
      key: 'source',
      width: 160,
      render: (value: string | null) => value ? sourceMap[value] || value : '-',
    },
    {
      title: '交付日期',
      dataIndex: 'delivery_date',
      key: 'delivery_date',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    {
      title: '下一步',
      dataIndex: 'next_step',
      key: 'next_step',
      width: 220,
      ellipsis: true,
      render: (value: string | null) => value || <Text type="danger">未填写</Text>,
    },
    {
      title: 'PM介入',
      dataIndex: 'needs_pm_help',
      key: 'needs_pm_help',
      width: 120,
      render: (value: string) => value === 'no' ? '-' : <Tag color="purple">{pmHelpLabels[value] || value}</Tag>,
    },
  ]

  return (
    <Table
      rowKey="id"
      size="small"
      pagination={{ pageSize: 8, showSizeChanger: false }}
      scroll={{ x: 980 }}
      columns={columns}
      dataSource={tasks}
    />
  )
}

export default function TaskInsight() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>()
  const [category, setCategory] = useState<string>()
  const [priority, setPriority] = useState<string>()
  const [assignee, setAssignee] = useState<string>()
  const [source, setSource] = useState<string>()

  const load = async () => {
    setLoading(true)
    try {
      const [taskList, personList, sourceList] = await Promise.all([
        fetchTasks(),
        fetchPersons(),
        fetchSources(),
      ])
      setTasks(taskList)
      setPersons(personList)
      setSources(sourceList)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const personMap = useMemo(
    () => Object.fromEntries(persons.map(person => [person.id, person.name])),
    [persons],
  )
  const sourceMap = useMemo(
    () => Object.fromEntries(sources.map(item => [item.id, item.name])),
    [sources],
  )

  const filteredTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return tasks.filter(task => {
      if (status && task.status !== status) return false
      if (category && task.category !== category) return false
      if (priority && task.priority !== priority) return false
      if (assignee && !taskHasPerson(task, assignee)) return false
      if (source && task.source_id !== source) return false
      if (keyword) {
        const haystack = [
          task.title,
          task.description,
          task.next_step || '',
          personMap[task.assignee_id || ''] || '',
          ...task.contributors.map(item => personMap[item.person_id] || item.person_id),
          sourceMap[task.source_id || ''] || '',
        ].join(' ').toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    })
  }, [assignee, category, personMap, priority, search, source, sourceMap, status, tasks])

  const activeTasks = filteredTasks.filter(isActiveTask)
  const overdueTasks = filteredTasks.filter(isOverdueTask)
  const blockedTasks = filteredTasks.filter(task => task.status === 'blocked')
  const unassignedTasks = filteredTasks.filter(task => isActiveTask(task) && !task.assignee_id && task.contributors.length === 0)
  const noNextStepTasks = filteredTasks.filter(task => task.status === 'in_progress' && !task.next_step)
  const needsPmTasks = filteredTasks.filter(task => isActiveTask(task) && task.needs_pm_help !== 'no')
  const staleTasks = filteredTasks.filter(isStaleTask)

  const summary = {
    total: filteredTasks.length,
    active: activeTasks.length,
    overdue: overdueTasks.length,
    blocked: blockedTasks.length,
    unassigned: unassignedTasks.length,
    needsPm: needsPmTasks.length,
  }

  const statusData = Object.entries(buildCountMap(filteredTasks, task => statusLabels[task.status].label))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)

  const priorityData = Object.entries(buildCountMap(filteredTasks, task => priorityLabels[task.priority].label))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)

  const sourceData = Object.entries(buildCountMap(filteredTasks, task => sourceMap[task.source_id || ''] || '无来源'))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)

  const assigneeData = Object.entries(buildInvestmentMap(activeTasks, personMap))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)

  const categoryData = Object.entries(buildCountMap(filteredTasks, task => categoryLabels[task.category]))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)

  const projectData = Object.entries(buildCountMap(filteredTasks, task => task.project || '未分类'))
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  const focusItems = [
    {
      key: 'overdue',
      label: `逾期事项 (${overdueTasks.length})`,
      children: <FocusTable tasks={overdueTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
    {
      key: 'blocked',
      label: `阻塞事项 (${blockedTasks.length})`,
      children: <FocusTable tasks={blockedTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
    {
      key: 'unassigned',
      label: `无人认领 (${unassignedTasks.length})`,
      children: <FocusTable tasks={unassignedTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
    {
      key: 'no-next-step',
      label: `缺下一步 (${noNextStepTasks.length})`,
      children: <FocusTable tasks={noNextStepTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
    {
      key: 'needs-pm',
      label: `需PM介入 (${needsPmTasks.length})`,
      children: <FocusTable tasks={needsPmTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
    {
      key: 'stale',
      label: `停滞事项 (${staleTasks.length})`,
      children: <FocusTable tasks={staleTasks} personMap={personMap} sourceMap={sourceMap} />,
    },
  ]

  if (loading) {
    return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  }

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Alert
        type="info"
        showIcon
        message="事项透视"
        description="这页更适合 PM 做盘点：快速看事项分布、关注点聚类，以及当前最需要推进的事项池。"
      />

      <Card>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input
            placeholder="搜索标题 / 描述 / 下一步 / 责任人 / 来源"
            value={search}
            onChange={event => setSearch(event.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder="状态"
            value={status}
            onChange={value => setStatus(value)}
            style={{ width: 120 }}
            options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))}
          />
          <Select
            allowClear
            placeholder="分类"
            value={category}
            onChange={value => setCategory(value)}
            style={{ width: 120 }}
            options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))}
          />
          <Select
            allowClear
            placeholder="优先级"
            value={priority}
            onChange={value => setPriority(value)}
            style={{ width: 120 }}
            options={Object.entries(priorityLabels).map(([value, config]) => ({ value, label: config.label }))}
          />
          <Select
            allowClear
            placeholder="责任人"
            value={assignee}
            onChange={value => setAssignee(value)}
            style={{ width: 140 }}
            options={persons.map(person => ({ value: person.id, label: person.name }))}
          />
          <Select
            allowClear
            placeholder="来源"
            value={source}
            onChange={value => setSource(value)}
            style={{ width: 180 }}
            options={sources.map(item => ({ value: item.id, label: item.name }))}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              setSearch('')
              setStatus(undefined)
              setCategory(undefined)
              setPriority(undefined)
              setAssignee(undefined)
              setSource(undefined)
              load()
            }}
          >
            重置并刷新
          </Button>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="事项总数" value={summary.total} prefix={<AppstoreOutlined />} /></Card>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="活跃事项" value={summary.active} /></Card>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="逾期" value={summary.overdue} valueStyle={{ color: '#ff4d4f' }} prefix={<ClockCircleOutlined />} /></Card>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="阻塞" value={summary.blocked} valueStyle={{ color: '#722ed1' }} prefix={<PauseCircleOutlined />} /></Card>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="无人认领" value={summary.unassigned} valueStyle={{ color: '#fa8c16' }} prefix={<UserDeleteOutlined />} /></Card>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <Card><Statistic title="需PM介入" value={summary.needsPm} valueStyle={{ color: '#eb2f96' }} prefix={<WarningOutlined />} /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12} xl={6}>
          <DimensionList title="状态分布" data={statusData} total={summary.total} />
        </Col>
        <Col xs={24} md={12} xl={6}>
          <DimensionList title="优先级分布" data={priorityData} total={summary.total} />
        </Col>
        <Col xs={24} md={12} xl={6}>
          <DimensionList title="分类分布" data={categoryData} total={summary.total} />
        </Col>
        <Col xs={24} md={12} xl={6}>
          <DimensionList title="来源分布" data={sourceData} total={summary.total} />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <DimensionList title="项目分布" data={projectData} total={summary.total} />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={10}>
          <Card title="责任人负荷分布">
            {assigneeData.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无活跃事项" />
            ) : (
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                {assigneeData.map(item => (
                  <div key={item.label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text>{item.label}</Text>
                      <Text type="secondary">{item.value}%</Text>
                    </div>
                    <Progress percent={Math.min(Math.round(item.value), 100)} showInfo={false} />
                  </div>
                ))}
              </Space>
            )}
          </Card>
        </Col>
        <Col xs={24} xl={14}>
          <Card title="当前关注点">
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <Alert
                type={summary.overdue > 0 || summary.blocked > 0 ? 'error' : 'success'}
                showIcon
                message={`当前共有 ${summary.overdue} 个逾期事项、${summary.blocked} 个阻塞事项`}
              />
              <Alert
                type={summary.unassigned > 0 ? 'warning' : 'success'}
                showIcon
                message={`无人认领 ${summary.unassigned} 个，缺下一步 ${noNextStepTasks.length} 个`}
              />
              <Alert
                type={summary.needsPm > 0 ? 'warning' : 'info'}
                showIcon
                message={`需 PM 介入 ${summary.needsPm} 个，停滞事项 ${staleTasks.length} 个`}
              />
            </Space>
          </Card>
        </Col>
      </Row>

      <Card title="高关注事项池">
        <Tabs items={focusItems} />
      </Card>
    </Space>
  )
}
