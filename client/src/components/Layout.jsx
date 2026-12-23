import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition ${
    isActive
      ? 'bg-slate-800 text-white'
      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
  }`

export default function Layout() {
  const { user, status, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="text-lg font-semibold tracking-tight text-white">
            Dep<span className="text-sky-400">Insight</span>
          </Link>

          <div className="flex items-center gap-1">
            {isAuthenticated ? (
              <>
                <NavLink to="/" end className={linkClass}>
                  New Scan
                </NavLink>
                <NavLink to="/projects" className={linkClass}>
                  Projects
                </NavLink>
                <span
                  className="ml-3 hidden max-w-40 truncate text-sm text-slate-300 sm:inline"
                  title={user?.email}
                >
                  {user?.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-2 rounded-md border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
                >
                  Logout
                </button>
              </>
            ) : status === 'loading' ? null : ( // restoring a saved session: show neither set of links
              <>
                <NavLink to="/login" className={linkClass}>
                  Login
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Register
                </NavLink>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
