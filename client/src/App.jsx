import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
// Explicit extension: on a case-insensitive filesystem (Windows, macOS) "./context/AuthContext"
// would also match context/authContext.js, which has no default export.
import AuthProvider from './context/AuthContext.jsx'
import Login from './pages/Login'
import NewScan from './pages/NewScan'
import NotFound from './pages/NotFound'
import ProjectHistory from './pages/ProjectHistory'
import Projects from './pages/Projects'
import Register from './pages/Register'
import ScanResult from './pages/ScanResult'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<NewScan />} />
              <Route path="/scans/:id" element={<ScanResult />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:id" element={<ProjectHistory />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
