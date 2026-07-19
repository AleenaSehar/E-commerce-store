import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'

export default function LoginPage() {
  const { status, hasAdminAccess, error: sessionError, signIn } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && hasAdminAccess) {
    return <Navigate replace to={location.state?.from?.pathname || '/'} />
  }

  if (status === 'authenticated' && !hasAdminAccess) {
    return <Navigate replace to="/access-denied" />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setFormError('')

    const result = await signIn(email.trim(), password)

    if (result.error) {
      setFormError(result.error)
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">Soleil &amp; Sage</div>
        <p className="eyebrow">Staff access</p>
        <h1>Sign in to the admin portal.</h1>
        <p className="auth-copy">
          Use a staff account assigned by the store owner. Customer accounts
          cannot access this portal.
        </p>
        <form onSubmit={handleSubmit}>
          <label>
            Email address
            <input
              required
              autoComplete="email"
              inputMode="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              required
              autoComplete="current-password"
              minLength="8"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {(formError || sessionError) && (
            <p className="form-error" role="alert">
              {formError || sessionError}
            </p>
          )}
          <button className="auth-submit" disabled={submitting} type="submit">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
      <aside className="auth-art" aria-hidden="true">
        <span>Secure operations</span>
      </aside>
    </main>
  )
}
