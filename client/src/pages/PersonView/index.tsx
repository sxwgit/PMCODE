import { useEffect, useState } from 'react'
import { Row, Col, Card, Progress, Tag, Table, Button, Modal, Form, Input, InputNumber, Select, Space, message } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { fetchPersons, fetchPersonWorkload, createPerson, deletePerson } from '../../api'
import type { Person, PersonWorkload, Task, PersonStatus } from '../../types'

const statusLabels: Record<PersonStatus, { label: string; color: string }> = {
  available: { label: '可用', color: 'green' },
  busy: { label: '忙碌', color: 'orange' },
  away: { label: '离开', color: 'default' },
}

function getLoadColor(ratio: number): string {
  if (ratio > 100) return '#722ed1'
  if (ratio > 80) return '#ff4d4f'
  if (ratio > 60) return '#faad14'
  return '#52c41a'
}

function PersonCard({ person, workload, onClick }: { person: Person; workload: PersonWorkload | null; onClick: () => void }) {
  const ratio = workload?.total_investment_ratio ?? 0
  const taskCount = workload?.task_count ?? 0
  const blocked = workload?.blocked_count ?? 0
  const highPri = workload?.high_priority_count ?? 0
  const stale = workload?.stale_count ?? 0
  const needsPm = workload?.needs_pm_count ?? 0
  const loadColor = getLoadColor(ratio)

  let riskTag = null
  if (ratio > 100) riskTag = <Tag color="red">超载</Tag>
  else if (ratio > 80) riskTag = <Tag color="orange">高负载</Tag>
  else if (taskCount === 0) riskTag = <Tag>闲置</Tag>

  return (
    <Card hoverable onClick={onClick} style={{ height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{person.name}</span>
        <Space>
          <Tag color={statusLabels[person.status].color}>{statusLabels[person.status].label}</Tag>
          {riskTag}
        </Space>
      </div>
      <div style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>
        {person.role || '未设置角色'} | 容量: {person.capacity_per_week}人天/周
      </div>
      {/* Key counts */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
        {blocked > 0 && <Tag color="red">阻塞 {blocked}</Tag>}
        {highPri > 0 && <Tag color="orange">高优 {highPri}</Tag>}
        {stale > 0 && <Tag color="gold">停滞 {stale}</Tag>}
        {needsPm > 0 && <Tag color="purple">需PM {needsPm}</Tag>}
      </div>
      <div style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#666' }}>
          <span>负载: {ratio.toFixed(0)}%</span>
          <span>{taskCount}个事项</span>
        </div>
        <Progress
          percent={Math.min(ratio, 100)}
          strokeColor={loadColor}
          showInfo={false}
          size="small"
          style={{ marginTop: 4 }}
        />
      </div>
    </Card>
  )
}

export default function PersonView() {
  const [persons, setPersons] = useState<Person[]>([])
  const [workloads, setWorkloads] = useState<Map<string, PersonWorkload>>(new Map())
  const [selectedPerson, setSelectedPerson] = useState<PersonWorkload | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [form] = Form.useForm()

  const load = async () => {
    try {
      const ps = await fetchPersons()
      setPersons(ps)
      const wm = new Map<string, PersonWorkload>()
      await Promise.all(ps.map(async p => {
        const w = await fetchPersonWorkload(p.id)
        wm.set(p.id, w)
      }))
      setWorkloads(wm)
    } catch (e: any) {
      message.error(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const showDetail = (personId: string) => {
    const w = workloads.get(personId)
    if (w) {
      setSelectedPerson(w)
      setDetailOpen(true)
    }
  }

  const handleAdd = async () => {
    const values = await form.validateFields()
    try {
      await createPerson(values)
      message.success('添加成功')
      setAddOpen(false)
      form.resetFields()
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const statusLabelsTask = {
    pending: '待处理', in_progress: '进行中', completed: '已完成', blocked: '阻塞', cancelled: '已取消',
  }

  const taskColumns = [
    { title: '标题', dataIndex: 'title', key: 'title', ellipsis: true },
    { title: '状态', dataIndex: 'status', key: 'status', width: 90, render: (v: string) => statusLabelsTask[v as keyof typeof statusLabelsTask] || v },
    { title: '进度', dataIndex: 'progress', key: 'progress', width: 100, render: (v: number) => <Progress percent={v} size="small" /> },
    { title: '投入比', dataIndex: 'investment_ratio', key: 'ratio', width: 80, render: (v: number | null) => v != null ? `${v}%` : '-' },
    { title: '交付日期', dataIndex: 'delivery_date', key: 'date', width: 110 },
  ]

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setAddOpen(true) }}>
          添加人员
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        {persons.map(p => (
          <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
            <PersonCard person={p} workload={workloads.get(p.id) ?? null} onClick={() => showDetail(p.id)} />
          </Col>
        ))}
      </Row>

      <Modal
        title={selectedPerson ? `${selectedPerson.person.name} 的事项详情` : ''}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={800}
      >
        {selectedPerson && (
          <>
            <div style={{ marginBottom: 16 }}>
              <Space>
                <span>总投入比: <strong>{selectedPerson.total_investment_ratio}%</strong></span>
                <span>总工作量: <strong>{selectedPerson.total_workload}人天</strong></span>
                <span>事项数: <strong>{selectedPerson.task_count}</strong></span>
              </Space>
            </div>
            <Table
              rowKey="id"
              columns={taskColumns}
              dataSource={selectedPerson.tasks}
              pagination={false}
              size="small"
            />
          </>
        )}
      </Modal>

      <Modal
        title="添加人员"
        open={addOpen}
        onOk={handleAdd}
        onCancel={() => setAddOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色">
            <Input placeholder="如：前端开发、后端开发、测试等" />
          </Form.Item>
          <Form.Item name="capacity_per_week" label="每周容量(人天)" initialValue={5}>
            <InputNumber min={0} max={7} />
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="available">
            <Select options={Object.entries(statusLabels).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
