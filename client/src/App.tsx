import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TaskList from './pages/TaskList'
import PersonView from './pages/PersonView'
import SourceManager from './pages/SourceManager'
import RiskBoard from './pages/RiskBoard'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/tasks" element={<TaskList />} />
        <Route path="/persons" element={<PersonView />} />
        <Route path="/sources" element={<SourceManager />} />
        <Route path="/risks" element={<RiskBoard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
