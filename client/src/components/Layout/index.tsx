import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Layout as AntLayout, Menu } from 'antd'
import {
  DashboardOutlined,
  UnorderedListOutlined,
  TeamOutlined,
  DatabaseOutlined,
} from '@ant-design/icons'

const { Header, Sider, Content } = AntLayout

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '工作台' },
  { key: '/tasks', icon: <UnorderedListOutlined />, label: '事项管理' },
  { key: '/persons', icon: <TeamOutlined />, label: '人员透视' },
  { key: '/sources', icon: <DatabaseOutlined />, label: '数据来源' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  const selectedKey = location.pathname.startsWith('/tasks') ? '/tasks' : location.pathname

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div style={{ height: 32, margin: 16, color: '#fff', textAlign: 'center', fontSize: collapsed ? 14 : 16, fontWeight: 600 }}>
          {collapsed ? 'PM' : 'PM Dashboard'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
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
