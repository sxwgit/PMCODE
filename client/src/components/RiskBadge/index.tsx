import { Tag } from 'antd'

const severityConfig = {
  critical: { color: 'red', label: '严重' },
  warning: { color: 'orange', label: '警告' },
  info: { color: 'blue', label: '提示' },
}

export default function RiskBadge({ severity }: { severity: 'critical' | 'warning' | 'info' }) {
  const cfg = severityConfig[severity]
  return <Tag color={cfg.color}>{cfg.label}</Tag>
}
