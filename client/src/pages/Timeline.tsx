import { useEffect, useMemo, useState } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import {
  Alert,
  Button,
  Card,
  Empty,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { fetchPersons, fetchSources, fetchTasks } from '../api'
import type { Person, Source, Task, TaskStatus } from '../types'

const { Text } = Typography

const dayCellWidth = 36
const labelWidth = 240

const statusColorMap: Record<TaskStatus, string> = {
  pending: '#faad14',
  in_progress: '#1677ff',
  completed: '#52c41a',
  blocked: '#722ed1',
  cancelled: '#bfbfbf',
}

type TimelineMode = 'task' | 'person'

type TimelineEntry = {
  id: string
  title: string
  subtitle: string
  bars: Array<{
    id: string
    title: string
    start: Dayjs
    end: Dayjs
    color: string
    meta: string
  }>
}

function toStart(task: Task) {
  return dayjs(task.created_at).startOf('day')
}

function toEnd(task: Task) {
  if (task.actual_delivery_date) return dayjs(task.actual_delivery_date).startOf('day')
  if (task.delivery_date) return dayjs(task.delivery_date).startOf('day')
  return dayjs().startOf('day')
}

function intersects(task: Task, rangeStart: Dayjs, rangeEnd: Dayjs) {
  const start = toStart(task)
  const end = toEnd(task)
  return !(end.isBefore(rangeStart, 'day') || start.isAfter(rangeEnd, 'day'))
}

function taskHasPerson(task: Task, personId: string) {
  return task.assignee_id === personId || task.contributors.some(item => item.person_id === personId)
}

function taskHasTeam(task: Task, personMap: Record<string, Person>, team: string) {
  if (task.assignee_id && personMap[task.assignee_id]?.resource_team === team) return true
  return task.contributors.some(item => personMap[item.person_id]?.resource_team === team)
}

function formatContributorSummary(task: Task, personMap: Record<string, Person>) {
  if (!task.contributors.length) {
    return task.assignee_id ? (personMap[task.assignee_id]?.name || '未分配') : '未分配'
  }
  return task.contributors
    .map(item => `${personMap[item.person_id]?.name || item.person_id}${item.investment_ratio}%`)
    .join(' / ')
}

function TimelineBar({
  bar,
  rangeStart,
}: {
  bar: TimelineEntry['bars'][number]
  rangeStart: Dayjs
}) {
  const left = Math.max(bar.start.diff(rangeStart, 'day'), 0) * dayCellWidth
  const width = Math.max(bar.end.diff(bar.start, 'day') + 1, 1) * dayCellWidth

  return (
    <Tooltip title={`${bar.title} | ${bar.meta}`}>
      <div
        style={{
          position: 'absolute',
          left,
          top: 10,
          width,
          height: 20,
          borderRadius: 6,
          background: bar.color,
          opacity: 0.9,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
          padding: '0 8px',
          color: '#fff',
          fontSize: 12,
          lineHeight: '20px',
        }}
      >
        {bar.title}
      </div>
    </Tooltip>
  )
}

export default function Timeline() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<TimelineMode>('task')
  const [windowDays, setWindowDays] = useState(30)
  const [filterStatus, setFilterStatus] = useState<string>()
  const [filterPerson, setFilterPerson] = useState<string>()
  const [filterSource, setFilterSource] = useState<string>()
  const [filterTeam, setFilterTeam] = useState<string>()
  const [filterTargetVersion, setFilterTargetVersion] = useState<string>()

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

  const rangeStart = useMemo(
    () => dayjs().startOf('day').subtract(Math.floor(windowDays / 3), 'day'),
    [windowDays],
  )
  const rangeEnd = useMemo(
    () => rangeStart.add(windowDays - 1, 'day'),
    [rangeStart, windowDays],
  )

  const dateColumns = useMemo(
    () => Array.from({ length: windowDays }, (_, index) => rangeStart.add(index, 'day')),
    [rangeStart, windowDays],
  )

  const personMap = useMemo(
    () => Object.fromEntries(persons.map(person => [person.id, person])),
    [persons],
  )
  const sourceMap = useMemo(
    () => Object.fromEntries(sources.map(source => [source.id, source.name])),
    [sources],
  )

  const teamOptions = useMemo(
    () => Array.from(new Set(persons.map(person => person.resource_team).filter(Boolean))).map(team => ({
      value: team as string,
      label: team as string,
    })),
    [persons],
  )

  const targetVersionOptions = useMemo(
    () => Array.from(new Set(tasks.map(task => task.target_version).filter(Boolean))).map(version => ({
      value: version as string,
      label: version as string,
    })),
    [tasks],
  )

  const filteredTasks = useMemo(
    () => tasks.filter(task => {
      if (filterStatus && task.status !== filterStatus) return false
      if (filterPerson && !taskHasPerson(task, filterPerson)) return false
      if (filterSource && task.source_id !== filterSource) return false
      if (filterTargetVersion && task.target_version !== filterTargetVersion) return false
      if (filterTeam && !taskHasTeam(task, personMap, filterTeam)) return false
      return intersects(task, rangeStart, rangeEnd)
    }),
    [filterPerson, filterSource, filterStatus, filterTargetVersion, filterTeam, personMap, rangeEnd, rangeStart, tasks],
  )

  const entries = useMemo<TimelineEntry[]>(() => {
    if (mode === 'task') {
      return filteredTasks.map(task => {
        const assignee = task.assignee_id ? personMap[task.assignee_id]?.name || '未知责任人' : '未分配'
        const end = toEnd(task)
        return {
          id: task.id,
          title: task.title,
          subtitle: `${formatContributorSummary(task, personMap)} | ${task.target_version || '未设版本'} | ${task.delivery_date || '无计划结束'}`,
          bars: [{
            id: task.id,
            title: task.title,
            start: toStart(task),
            end,
            color: statusColorMap[task.status],
            meta: `${assignee} | 投入 ${formatContributorSummary(task, personMap)} | 计划 ${task.delivery_date || '-'} | 实际 ${task.actual_delivery_date || '-'} | 状态 ${task.status}`,
          }],
        }
      })
    }

    return persons
      .filter(person => !filterPerson || person.id === filterPerson)
      .filter(person => !filterTeam || person.resource_team === filterTeam)
      .map(person => {
        const personTasks = filteredTasks.filter(task => taskHasPerson(task, person.id))
        return {
          id: person.id,
          title: person.name,
          subtitle: `${person.role || '未设角色'} | ${person.resource_team || '未设团队'} | ${personTasks.length} 个事项`,
          bars: personTasks.map(task => ({
            id: task.id,
            title: task.title,
            start: toStart(task),
            end: toEnd(task),
            color: statusColorMap[task.status],
            meta: `${task.target_version || '未设版本'} | 我的投入 ${
              task.contributors.find(item => item.person_id === person.id)?.investment_ratio ?? task.investment_ratio ?? 0
            }% | 来源 ${task.source_id ? sourceMap[task.source_id] || task.source_id : '-'} | 计划 ${task.delivery_date || '-'}`,
          })),
        }
      })
      .filter(entry => entry.bars.length > 0)
  }, [filterPerson, filterTeam, filteredTasks, mode, personMap, persons, sourceMap])

  const todayOffset = dayjs().startOf('day').diff(rangeStart, 'day')
  const timelineWidth = dateColumns.length * dayCellWidth

  if (loading) {
    return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  }

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Alert
        type="info"
        showIcon
        message="时间透视"
        description="第一版按天展示事项生命周期。事项视图看单项节奏，人员视图看主责任人名下事项分布。"
      />

      <Card>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Segmented<TimelineMode>
            value={mode}
            onChange={value => setMode(value)}
            options={[
              { label: '按事项', value: 'task' },
              { label: '按人员', value: 'person' },
            ]}
          />
          <Segmented
            value={windowDays}
            onChange={value => setWindowDays(value as number)}
            options={[
              { label: '14天', value: 14 },
              { label: '30天', value: 30 },
              { label: '60天', value: 60 },
              { label: '90天', value: 90 },
            ]}
          />
          <Select
            allowClear
            placeholder="状态"
            value={filterStatus}
            onChange={value => setFilterStatus(value)}
            style={{ width: 120 }}
            options={[
              { value: 'pending', label: '待处理' },
              { value: 'in_progress', label: '进行中' },
              { value: 'completed', label: '已完成' },
              { value: 'blocked', label: '阻塞' },
              { value: 'cancelled', label: '已取消' },
            ]}
          />
          <Select
            allowClear
            showSearch
            placeholder="责任人"
            value={filterPerson}
            onChange={value => setFilterPerson(value)}
            style={{ width: 140 }}
            options={persons.map(person => ({ value: person.id, label: person.name }))}
          />
          <Select
            allowClear
            placeholder="资源团队"
            value={filterTeam}
            onChange={value => setFilterTeam(value)}
            style={{ width: 160 }}
            options={teamOptions}
          />
          <Select
            allowClear
            placeholder="来源"
            value={filterSource}
            onChange={value => setFilterSource(value)}
            style={{ width: 160 }}
            options={sources.map(source => ({ value: source.id, label: source.name }))}
          />
          <Select
            allowClear
            placeholder="目标版本"
            value={filterTargetVersion}
            onChange={value => setFilterTargetVersion(value)}
            style={{ width: 140 }}
            options={targetVersionOptions}
          />
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        </div>

        <div style={{ marginTop: 16, color: '#666', fontSize: 13 }}>
          时间窗口：{rangeStart.format('YYYY-MM-DD')} 至 {rangeEnd.format('YYYY-MM-DD')}
        </div>
      </Card>

      <Card bodyStyle={{ padding: 0 }}>
        {entries.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="当前筛选条件下没有可展示的时间轴数据" style={{ padding: 40 }} />
        ) : (
          <div style={{ overflow: 'auto' }}>
            <div style={{ minWidth: labelWidth + timelineWidth }}>
              <div style={{ display: 'flex', position: 'sticky', top: 0, zIndex: 2, background: '#fff', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ width: labelWidth, padding: '12px 16px', fontWeight: 600 }}>
                  {mode === 'task' ? '事项' : '人员'}
                </div>
                <div style={{ position: 'relative', width: timelineWidth, display: 'flex' }}>
                  {dateColumns.map(date => (
                    <div
                      key={date.format('YYYY-MM-DD')}
                      style={{
                        width: dayCellWidth,
                        borderLeft: '1px solid #f0f0f0',
                        padding: '8px 4px',
                        fontSize: 11,
                        color: '#666',
                        textAlign: 'center',
                        background: date.isSame(dayjs(), 'day') ? '#e6f4ff' : '#fff',
                      }}
                    >
                      <div>{date.format('MM-DD')}</div>
                      <div>{date.format('dd')}</div>
                    </div>
                  ))}
                  {todayOffset >= 0 && todayOffset < dateColumns.length && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: todayOffset * dayCellWidth,
                        width: 2,
                        background: '#1677ff',
                      }}
                    />
                  )}
                </div>
              </div>

              {entries.map(entry => (
                <div key={entry.id} style={{ display: 'flex', borderBottom: '1px solid #f5f5f5', minHeight: 56 }}>
                  <div style={{ width: labelWidth, padding: '10px 16px' }}>
                    <div style={{ fontWeight: 500 }}>{entry.title}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{entry.subtitle}</Text>
                  </div>
                  <div style={{ position: 'relative', width: timelineWidth, backgroundImage: 'linear-gradient(to right, #f5f5f5 1px, transparent 1px)', backgroundSize: `${dayCellWidth}px 100%` }}>
                    {todayOffset >= 0 && todayOffset < dateColumns.length && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: todayOffset * dayCellWidth,
                          width: 2,
                          background: '#91caff',
                        }}
                      />
                    )}
                    {entry.bars.map(bar => (
                      <TimelineBar key={bar.id} bar={bar} rangeStart={rangeStart} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card size="small">
        <Space wrap>
          <Tag color="blue">进行中</Tag>
          <Tag color="green">已完成</Tag>
          <Tag color="gold">待处理</Tag>
          <Tag color="purple">阻塞</Tag>
          <Tag>开始时间取创建时间</Tag>
          <Tag>结束时间优先实际完成，否则取计划完成</Tag>
        </Space>
      </Card>
    </Space>
  )
}
