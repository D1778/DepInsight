import axios from 'axios'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
})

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

client.interceptors.response.use(
  (response) => response,
  (err) => Promise.reject(toApiError(err)),
)

export default client
