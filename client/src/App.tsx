import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TaskInsight from './pages/TaskInsight'
import TaskList from './pages/TaskList'
import PersonView from './pages/PersonView'
import SourceManager from './pages/SourceManager'
import RiskBoard from './pages/RiskBoard'
import Timeline from './pages/Timeline'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/task-insight" element={<TaskInsight />} />
        <Route path="/tasks" element={<TaskList />} />
        <Route path="/persons" element={<PersonView />} />
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/sources" element={<SourceManager />} />
        <Route path="/risks" element={<RiskBoard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
