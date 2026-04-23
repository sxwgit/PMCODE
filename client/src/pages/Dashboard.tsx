import { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Tag, List, Spin } from 'antd'
import {
  UnorderedListOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { fetchDashboardSummary, fetchRisks } from '../api'
import type { DashboardSummary, RiskItem } from '../types'

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [risks, setRisks] = useState<RiskItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [s, r] = await Promise.all([fetchDashboardSummary(), fetchRisks()])
        setSummary(s)
        setRisks(r)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />
  if (!summary) return <div>加载失败</div>

  const categoryLabels: Record<string, string> = {
    requirement: '需求', bug: '问题单', alert: '告警', cleanup: '清理', other: '其他',
  }

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={12} sm={8} md={4}>
          <Card><Statistic title="总事项" value={summary.total_tasks} prefix={<UnorderedListOutlined />} /></Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card><Statistic title="进行中" value={summary.in_progress} prefix={<PlayCircleOutlined />} valueStyle={{ color: '#1890ff' }} /></Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card><Statistic title="已完成" value={summary.completed} prefix={<CheckCircleOutlined />} valueStyle={{ color: '#52c41a' }} /></Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card><Statistic title="已逾期" value={summary.overdue} prefix={<ClockCircleOutlined />} valueStyle={{ color: '#ff4d4f' }} /></Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card><Statistic title="阻塞" value={summary.blocked} prefix={<StopOutlined />} valueStyle={{ color: '#722ed1' }} /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} md={12}>
          <Card title="分类分布">
            {Object.entries(summary.by_category).map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span>{categoryLabels[k] || k}</span>
                <Tag>{v}</Tag>
              </div>
            ))}
            {Object.keys(summary.by_category).length === 0 && <div style={{ color: '#999' }}>暂无数据</div>}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="状态分布">
            {Object.entries(summary.by_status).map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span>{k}</span>
                <Tag>{v}</Tag>
              </div>
            ))}
            {Object.keys(summary.by_status).length === 0 && <div style={{ color: '#999' }}>暂无数据</div>}
          </Card>
        </Col>
      </Row>

      <Card title="风险提示" style={{ marginTop: 24 }}>
        {risks.length === 0 ? (
          <div style={{ color: '#999', textAlign: 'center', padding: 20 }}>暂无风险</div>
        ) : (
          <List
            dataSource={risks.slice(0, 20)}
            renderItem={(item: RiskItem) => (
              <List.Item>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                  <Tag color={item.severity === 'critical' ? 'red' : item.severity === 'warning' ? 'orange' : 'blue'}>
                    {item.severity === 'critical' ? '严重' : item.severity === 'warning' ? '警告' : '提示'}
                  </Tag>
                  <span>{item.message}</span>
                </div>
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  )
}
