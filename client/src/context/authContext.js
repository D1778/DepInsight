import { createContext } from 'react'

// Shape: { user, token, status, isAuthenticated, login, register, logout }
// status is 'loading' (restoring a saved session), 'authenticated' or 'anonymous'.
export const AuthContext = createContext(null)
