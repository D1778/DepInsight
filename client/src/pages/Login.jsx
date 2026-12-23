import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import ErrorBox from '../components/ErrorBox'
import FormField from '../components/FormField'
import Loader from '../components/Loader'
import useAuth from '../hooks/useAuth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { status, login } = useAuth()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') return <Loader label="Checking your session…" />
  // Already logged in (or just logged in): go where the user was headed.
  if (status === 'authenticated') return <Navigate to={location.state?.from || '/'} replace />

  const clearError = (field) => setErrors((prev) => ({ ...prev, [field]: undefined }))

  function validate() {
    const next = {}
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (password === '') next.password = 'Enter your password.'
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const next = validate()
    setErrors(next)
    setApiError(null)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      await login(email.trim(), password)
      // The redirect happens above once the auth status becomes "authenticated".
    } catch (err) {
      setApiError(err)
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-md">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <p className="mt-2 text-slate-400">Log in to scan your dependencies and see your projects.</p>

      {location.state?.expired && (
        <p
          role="status"
          className="mt-6 rounded-lg border border-amber-700/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-200"
        >
          Your session expired. Please log in again.
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-8">
        <fieldset disabled={submitting} className="space-y-5">
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            placeholder="you@example.com"
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearError('email')
            }}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            error={errors.password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearError('password')
            }}
          />

          {apiError && <ErrorBox error={apiError} />}

          <button
            type="submit"
            className="w-full rounded-md bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </fieldset>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        New to DepInsight?{' '}
        <Link
          to="/register"
          state={location.state?.from ? { from: location.state.from } : undefined}
          className="font-medium text-sky-400 transition hover:text-sky-300"
        >
          Create an account
        </Link>
      </p>
    </section>
  )
}
