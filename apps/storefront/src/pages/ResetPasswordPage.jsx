import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import PasswordField from '../components/PasswordField.jsx'

export default function ResetPasswordPage() {
  const { configured, loading, session, signOut, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirmation: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault(); setError('')
    if (form.password !== form.confirmation) { setError('The passwords do not match'); return }
    setSubmitting(true)
    const result = await updatePassword(form.password)
    if (result.error) { setSubmitting(false); setError(result.error.message); return }
    await signOut()
    navigate('/sign-in', {
      replace: true,
      state: { passwordReset: true },
    })
  }

  if (!configured) return <section className="page-width empty-state"><h1>Password recovery is not configured.</h1></section>
  if (loading) return <section className="page-width empty-state"><p>Validating your recovery link…</p></section>
  if (!session) return <section className="page-width section auth-page"><div className="auth-card"><p className="eyebrow">Invalid recovery link</p><h1>Request a new password-reset link.</h1><p>This link is missing, invalid, or has expired.</p><Link className="primary-link recovery-link" to="/forgot-password">Request another link</Link></div></section>

  return <section className="page-width section auth-page"><div className="auth-card"><p className="eyebrow">Secure your account</p><h1>Choose a new password</h1><p>Use at least eight characters and avoid reusing an old password.</p><form onSubmit={(event) => void submit(event)}><PasswordField autoComplete="new-password" label="New password" name="password" show={showPassword} toggleShow={() => setShowPassword((value) => !value)} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><PasswordField autoComplete="new-password" label="Confirm password" name="confirmation" show={showPassword} toggleShow={() => setShowPassword((value) => !value)} value={form.confirmation} onChange={(event) => setForm({ ...form, confirmation: event.target.value })} />{error && <p className="form-error">{error}</p>}<button className="primary-link" disabled={submitting} type="submit">{submitting ? 'Updating…' : 'Update password'}</button></form></div></section>
}
