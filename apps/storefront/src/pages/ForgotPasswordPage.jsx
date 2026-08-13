import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'

export default function ForgotPasswordPage() {
  const { configured, requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault(); setSubmitting(true); setError('')
    const result = await requestPasswordReset(email.trim())
    setSubmitting(false)
    if (result.error) { setError(result.error.message); return }
    setSent(true)
  }

  if (!configured) return <section className="page-width empty-state"><p className="eyebrow">Configuration required</p><h1>Password recovery is not connected locally.</h1></section>

  return <section className="page-width section auth-page"><div className="auth-card"><p className="eyebrow">Account recovery</p><h1>Reset your password</h1>{sent ? <><p>If an account exists for <strong>{email}</strong>, Supabase will send a password-reset link. Check spam if it does not arrive.</p><Link className="primary-link recovery-link" to="/sign-in">Return to sign in</Link></> : <><p>Enter the email connected to your customer account.</p><form onSubmit={(event) => void submit(event)}><label>Email <span className="required-mark">*</span><input required autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>{error && <p className="form-error">{error}</p>}<button className="primary-link" disabled={submitting} type="submit">{submitting ? 'Sending…' : 'Send reset link'}</button></form><Link className="forgot-password-link centered-link" to="/sign-in">Back to sign in</Link></>}</div></section>
}
