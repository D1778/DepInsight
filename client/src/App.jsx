import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import NewScan from './pages/NewScan'
import NotFound from './pages/NotFound'
import ProjectHistory from './pages/ProjectHistory'
import Projects from './pages/Projects'
import ScanResult from './pages/ScanResult'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<NewScan />} />
          <Route path="/scans/:id" element={<ScanResult />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectHistory />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
