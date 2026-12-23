import axios from 'axios'

const TOKEN_KEY = 'depinsight_token'

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY)
export const setStoredToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearStoredToken = () => localStorage.removeItem(TOKEN_KEY)

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
})

// The auth context registers a function here that logs the user out and redirects to
// /login. It lives outside React so this module never has to import any component code.
let onUnauthorized = null
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

// A 401 from these means "wrong email or password", not "your session is invalid",
// so it must stay a normal form error instead of logging the user out.
const isCredentialsRequest = (url = '') =>
  url.endsWith('/auth/login') || url.endsWith('/auth/register')

// Turns any failure into { code, message }, using the backend's
// { success: false, error: { code, message } } shape when there is one.
function toApiError(err) {
  const apiError = err.response?.data?.error
  if (apiError?.code && apiError?.message) {
    return { code: apiError.code, message: apiError.message }
  }

  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    return {
      code: 'TIMEOUT',
      message: 'The server took too long to respond. Please try again.',
    }
  }

  if (!err.response) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the server. Check your connection and try again.',
    }
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'Something went wrong. Please try again.',
  }
}

// Read the token at request time so a login or logout takes effect immediately.
client.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (response) => response,
  (err) => {
    if (err.response?.status === 401 && !isCredentialsRequest(err.config?.url)) {
      onUnauthorized?.()
    }
    return Promise.reject(toApiError(err))
  },
)

export default client
