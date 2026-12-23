import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import ErrorBox from '../components/ErrorBox'
import FormField from '../components/FormField'
import Loader from '../components/Loader'
import useAuth from '../hooks/useAuth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const { status, register } = useAuth()
  const location = useLocation()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') return <Loader label="Checking your session…" />
  if (status === 'authenticated') return <Navigate to={location.state?.from || '/'} replace />

  const clearError = (field) => setErrors((prev) => ({ ...prev, [field]: undefined }))

  // Same rules as the server: name 2-50 characters, valid email, password at least 8.
  function validate() {
    const next = {}
    const trimmedName = name.trim()
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      next.name = 'Name must be between 2 and 50 characters.'
    }
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Password must be at least 8 characters.'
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
      await register(name.trim(), email.trim(), password)
      // The redirect happens above once the auth status becomes "authenticated".
    } catch (err) {
      setApiError(err)
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-md">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <p className="mt-2 text-slate-400">Your projects and scans are private to your account.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8">
        <fieldset disabled={submitting} className="space-y-5">
          <FormField
            id="name"
            label="Name"
            type="text"
            autoComplete="name"
            value={name}
            maxLength={50}
            placeholder="Ada Lovelace"
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value)
              clearError('name')
            }}
          />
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
            autoComplete="new-password"
            value={password}
            hint="At least 8 characters."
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
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </fieldset>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account?{' '}
        <Link
          to="/login"
          state={location.state?.from ? { from: location.state.from } : undefined}
          className="font-medium text-sky-400 transition hover:text-sky-300"
        >
          Log in
        </Link>
      </p>
    </section>
  )
}
