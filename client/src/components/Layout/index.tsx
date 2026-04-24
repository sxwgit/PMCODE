import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Layout as AntLayout, Menu } from 'antd'
import {
  AppstoreOutlined,
  CalendarOutlined,
  DashboardOutlined,
  UnorderedListOutlined,
  TeamOutlined,
  DatabaseOutlined,
  WarningOutlined,
} from '@ant-design/icons'

const { Header, Sider, Content } = AntLayout

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/task-insight', icon: <AppstoreOutlined />, label: '事项透视' },
  { key: '/tasks', icon: <UnorderedListOutlined />, label: '事项列表' },
  { key: '/persons', icon: <TeamOutlined />, label: '人员透视' },
  { key: '/timeline', icon: <CalendarOutlined />, label: '时间透视' },
  { key: '/sources', icon: <DatabaseOutlined />, label: '来源管理' },
  { key: '/risks', icon: <WarningOutlined />, label: '风险看板' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div style={{ height: 32, margin: 16, color: '#fff', textAlign: 'center', fontSize: collapsed ? 14 : 16, fontWeight: 600 }}>
          {collapsed ? 'PM' : 'PM Dashboard'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <AntLayout>
        <Header style={{ padding: '0 24px', background: '#fff', fontSize: 18, fontWeight: 500 }}>
          项目管理透视看板
        </Header>
        <Content style={{ margin: 24 }}>
          {children}
        </Content>
      </AntLayout>
    </AntLayout>
  )
}
