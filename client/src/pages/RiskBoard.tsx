import { useEffect, useState } from 'react'
import { Card, List, Tag, Tabs, Spin } from 'antd'
import { fetchRisks } from '../api'
import type { RiskItem } from '../types'

const severityColor = { critical: 'red', warning: 'orange', info: 'blue' }
const severityLabel = { critical: '严重', warning: '警告', info: '提示' }

export default function RiskBoard() {
  const [risks, setRisks] = useState<RiskItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchRisks()
      .then(setRisks)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />

  const critical = risks.filter(r => r.severity === 'critical')
  const warning = risks.filter(r => r.severity === 'warning')
  const info = risks.filter(r => r.severity === 'info')

  const renderList = (items: RiskItem[]) => (
    items.length === 0
      ? <div style={{ color: '#999', textAlign: 'center', padding: 40 }}>暂无此级别风险</div>
      : (
        <List
          dataSource={items}
          renderItem={(item) => (
            <List.Item>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%' }}>
                <Tag color={severityColor[item.severity]}>{severityLabel[item.severity]}</Tag>
                <div>
                  <div>{item.message}</div>
                  <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                    {item.task && <span>事项: {item.task.title}</span>}
                    {item.person && <span>人员: {item.person.name}</span>}
                  </div>
                </div>
              </div>
            </List.Item>
          )}
        />
      )
  )

  const tabItems = [
    { key: 'all', label: `全部 (${risks.length})`, children: renderList(risks) },
    { key: 'critical', label: `严重 (${critical.length})`, children: renderList(critical) },
    { key: 'warning', label: `警告 (${warning.length})`, children: renderList(warning) },
    { key: 'info', label: `提示 (${info.length})`, children: renderList(info) },
  ]

  return (
    <Card title="风险看板">
      <Tabs items={tabItems} />
    </Card>
  )
}
