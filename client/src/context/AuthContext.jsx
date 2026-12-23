import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as authApi from '../api/auth'
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client'
import { AuthContext } from './AuthContextObject'

const ANONYMOUS = { user: null, token: null, status: 'anonymous' }

// Must be rendered inside the router (it navigates to /login when a session ends).
export default function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [state, setState] = useState(() => {
    const token = getStoredToken()
    // With a saved token we are "loading" until /auth/me confirms it is still valid.
    return token ? { user: null, token, status: 'loading' } : ANONYMOUS
  })

  const logout = useCallback(() => {
    clearStoredToken()
    setState(ANONYMOUS)
  }, [])

  // Restore the session on first load.
  useEffect(() => {
    const token = getStoredToken()
    if (!token) return

    let cancelled = false
    authApi.getMe().then(
      ({ user }) => {
        if (!cancelled) setState({ user, token, status: 'authenticated' })
      },
      (err) => {
        if (cancelled) return
        // Only an invalid token is discarded; if the server is just unreachable the
        // token is kept so the next reload can try again.
        if (err.code === 'UNAUTHORIZED') clearStoredToken()
        setState(ANONYMOUS)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  // Any 401 from the API (expired or invalid token) ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!getStoredToken()) return // already logged out (several requests can fail at once)
      logout()
      navigate('/login', { replace: true, state: { expired: true } })
    })
    return () => setUnauthorizedHandler(null)
  }, [logout, navigate])

  const login = useCallback(async (email, password) => {
    const { token, user } = await authApi.login({ email, password })
    setStoredToken(token)
    setState({ user, token, status: 'authenticated' })
    return user
  }, [])

  const register = useCallback(async (name, email, password) => {
    const { token, user } = await authApi.register({ name, email, password })
    setStoredToken(token)
    setState({ user, token, status: 'authenticated' })
    return user
  }, [])

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      login,
      register,
      logout,
    }),
    [state, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
