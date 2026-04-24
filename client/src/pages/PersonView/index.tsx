import { useEffect, useState } from 'react'
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { createPerson, fetchPersonWorkload, fetchPersons, updatePerson } from '../../api'
import type { Person, PersonStatus, PersonWorkload } from '../../types'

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

function PersonCard({
  person,
  workload,
  onClick,
  onEdit,
}: {
  person: Person
  workload: PersonWorkload | null
  onClick: () => void
  onEdit: () => void
}) {
  const ratio = workload?.total_investment_ratio ?? 0
  const taskCount = workload?.task_count ?? 0
  const blocked = workload?.blocked_count ?? 0
  const highPriority = workload?.high_priority_count ?? 0
  const stale = workload?.stale_count ?? 0
  const needsPm = workload?.needs_pm_count ?? 0

  let riskTag = null
  if (ratio > 100) riskTag = <Tag color="red">超载</Tag>
  else if (ratio > 80) riskTag = <Tag color="orange">高负载</Tag>
  else if (taskCount === 0) riskTag = <Tag>闲置</Tag>

  return (
    <Card hoverable onClick={onClick} style={{ height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{person.name}</span>
        <Space size={4} wrap>
          <Tag color={statusLabels[person.status].color}>{statusLabels[person.status].label}</Tag>
          {riskTag}
        </Space>
      </div>

      <div style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>
        {person.role || '未设置角色'}
      </div>

      <div style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>
        团队：{person.resource_team || '未设置'} | 容量：{person.capacity_per_week} 人天/周
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
        {blocked > 0 && <Tag color="red">阻塞 {blocked}</Tag>}
        {highPriority > 0 && <Tag color="orange">高优 {highPriority}</Tag>}
        {stale > 0 && <Tag color="gold">停滞 {stale}</Tag>}
        {needsPm > 0 && <Tag color="purple">需协助 {needsPm}</Tag>}
      </div>

      <div style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#666' }}>
          <span>负载：{ratio.toFixed(0)}%</span>
          <Space size={8}>
            <span>{taskCount} 个事项</span>
            <a
              onClick={event => {
                event.stopPropagation()
                onEdit()
              }}
            >
              编辑
            </a>
          </Space>
        </div>
        <Progress
          percent={Math.min(ratio, 100)}
          strokeColor={getLoadColor(ratio)}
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
  const [editingPerson, setEditingPerson] = useState<Person | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [form] = Form.useForm()

  const load = async () => {
    try {
      const personList = await fetchPersons()
      setPersons(personList)

      const nextWorkloads = new Map<string, PersonWorkload>()
      await Promise.all(personList.map(async person => {
        const workload = await fetchPersonWorkload(person.id)
        nextWorkloads.set(person.id, workload)
      }))
      setWorkloads(nextWorkloads)
    } catch (error: any) {
      message.error(error.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openCreate = () => {
    setEditingPerson(null)
    form.resetFields()
    form.setFieldsValue({ capacity_per_week: 5, status: 'available' })
    setAddOpen(true)
  }

  const openEdit = (person: Person) => {
    setEditingPerson(person)
    form.setFieldsValue(person)
    setAddOpen(true)
  }

  const showDetail = (personId: string) => {
    const workload = workloads.get(personId)
    if (!workload) return
    setSelectedPerson(workload)
    setDetailOpen(true)
  }

  const handleAdd = async () => {
    const values = await form.validateFields()
    try {
      const payload = {
        ...values,
        resource_team: values.resource_team?.trim() || undefined,
      }
      if (editingPerson) {
        await updatePerson(editingPerson.id, payload)
        message.success('更新成功')
      } else {
        await createPerson(payload)
        message.success('添加成功')
      }
      setAddOpen(false)
      setEditingPerson(null)
      form.resetFields()
      load()
    } catch (error: any) {
      message.error(error.message)
    }
  }

  const taskStatusLabels: Record<string, string> = {
    pending: '待处理',
    in_progress: '进行中',
    completed: '已完成',
    blocked: '阻塞',
    cancelled: '已取消',
  }

  const taskColumns = [
    { title: '标题', dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (value: string) => taskStatusLabels[value] || value,
    },
    {
      title: '目标版本',
      dataIndex: 'target_version',
      key: 'target_version',
      width: 120,
      render: (value: string | null) => value || '-',
    },
    {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      width: 100,
      render: (value: number) => <Progress percent={value} size="small" />,
    },
    {
      title: '我的角色',
      dataIndex: 'person_contribution_role',
      key: 'person_contribution_role',
      width: 90,
      render: (value: string | null) => (
        value === 'owner' ? '主力' : value === 'coordination' ? '协调' : value === 'support' ? '支持' : '-'
      ),
    },
    {
      title: '我的投入',
      dataIndex: 'person_investment_ratio',
      key: 'person_investment_ratio',
      width: 80,
      render: (value: number | null) => (value != null ? `${value}%` : '-'),
    },
    { title: '交付日期', dataIndex: 'delivery_date', key: 'delivery_date', width: 110 },
  ]

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加人员
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        {persons.map(person => (
          <Col key={person.id} xs={24} sm={12} md={8} lg={6}>
            <PersonCard
              person={person}
              workload={workloads.get(person.id) ?? null}
              onClick={() => showDetail(person.id)}
              onEdit={() => openEdit(person)}
            />
          </Col>
        ))}
      </Row>

      <Modal
        title={selectedPerson ? `${selectedPerson.person.name} 的事项详情` : ''}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={900}
      >
        {selectedPerson && (
          <>
            <div style={{ marginBottom: 16 }}>
              <Space wrap>
                <span>角色：<strong>{selectedPerson.person.role || '未设置'}</strong></span>
                <span>团队：<strong>{selectedPerson.person.resource_team || '未设置'}</strong></span>
                <span>总投入比：<strong>{selectedPerson.total_investment_ratio}%</strong></span>
                <span>总工作量：<strong>{selectedPerson.total_workload} 人天</strong></span>
                <span>事项数：<strong>{selectedPerson.task_count}</strong></span>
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
        title={editingPerson ? '编辑人员' : '添加人员'}
        open={addOpen}
        onOk={handleAdd}
        onCancel={() => {
          setAddOpen(false)
          setEditingPerson(null)
        }}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色">
            <Input placeholder="如：前端开发、后端开发、测试等" />
          </Form.Item>
          <Form.Item name="resource_team" label="资源团队">
            <Input placeholder="如：平台前端组、测试组" />
          </Form.Item>
          <Form.Item name="capacity_per_week" label="每周容量(人天)" initialValue={5}>
            <InputNumber min={0} max={7} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="available">
            <Select options={Object.entries(statusLabels).map(([value, config]) => ({ value, label: config.label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
