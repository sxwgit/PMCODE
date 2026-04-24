import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TaskList from './pages/TaskList'
import PersonView from './pages/PersonView'
import SourceManager from './pages/SourceManager'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/tasks" element={<TaskList />} />
        <Route path="/tasks/:tab" element={<TaskList />} />
        <Route path="/persons" element={<PersonView />} />
        <Route path="/sources" element={<SourceManager />} />
        {/* Legacy redirects */}
        <Route path="/task-insight" element={<Navigate to="/tasks/insight" replace />} />
        <Route path="/timeline" element={<Navigate to="/tasks/timeline" replace />} />
        <Route path="/risks" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
