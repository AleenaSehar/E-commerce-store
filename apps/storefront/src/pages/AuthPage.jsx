import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import PasswordField from '../components/PasswordField.jsx'

export default function AuthPage() {
  const { configured, signIn, signUp, user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState('sign-in')
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const resetComplete = Boolean(location.state?.passwordReset)

  if (user) {
    return <Navigate replace to={location.state?.from || '/account'} />
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setMessage('')

    const result = mode === 'sign-in'
      ? await signIn(form.email, form.password)
      : await signUp(form.email, form.password, form.fullName)

    setSubmitting(false)
    if (result.error) {
      setError(result.error.message)
      return
    }

    if (mode === 'sign-up' && !result.data.session) {
      setMessage('Account created. Check your email to confirm it, then sign in.')
      setMode('sign-in')
      return
    }

    navigate(location.state?.from || '/account', { replace: true })
  }

  if (!configured) {
    return (
      <section className="page-width empty-state">
        <p className="eyebrow">Configuration required</p>
        <h1>Customer accounts are not connected locally.</h1>
        <p>Add the storefront Supabase URL and publishable key to enable sign in.</p>
      </section>
    )
  }

  return (
    <section className="page-width section auth-page">
      <div className="auth-card">
        <p className="eyebrow">{mode === 'sign-in' ? 'Welcome back' : 'Join Soleil & Sage'}</p>
        <h1>{mode === 'sign-in' ? 'Sign in to your account' : 'Create your account'}</h1>
        <p>Keep every order together and follow fulfillment without copying order numbers.</p>
        {resetComplete && <p className="form-message">Password updated successfully. Sign in with your new password.</p>}
        <form onSubmit={(event) => void submit(event)}>
          {mode === 'sign-up' && (
            <label>Full name <span className="required-mark">*</span>
              <input required autoComplete="name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
            </label>
          )}
          <label>Email <span className="required-mark">*</span>
            <input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          <PasswordField autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} label="Password" name="password" show={showPassword} toggleShow={() => setShowPassword((current) => !current)} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          {mode === 'sign-in' && <Link className="forgot-password-link" to="/forgot-password">Forgot your password?</Link>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-message">{message}</p>}
          <button className="primary-link" disabled={submitting} type="submit">
            {submitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <button className="text-button auth-switch" type="button" onClick={() => {
          setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
          setError('')
          setMessage('')
        }}>
          {mode === 'sign-in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </div>
    </section>
  )
}
