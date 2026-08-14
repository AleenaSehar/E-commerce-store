import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const roleLabels = {
  inventory_staff: 'Inventory staff',
  manager: 'Manager',
  admin: 'Administrator',
}

function StaffCard({ currentUserId, member, onReload, session }) {
  const [role, setRole] = useState(member.role)
  const [accessEnabled, setAccessEnabled] = useState(member.staff_access_enabled)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const unchanged = role === member.role && accessEnabled === member.staff_access_enabled

  async function save() {
    setSaving(true)
    setError('')
    try {
      await apiRequest(`/api/admin/team/${member.id}`, session.access_token, {
        method: 'PATCH',
        body: JSON.stringify({ role, accessEnabled }),
      })
      await onReload()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="team-card">
      <div className="team-identity">
        <span className={`stock-status ${member.staff_access_enabled ? 'healthy' : 'low'}`}>
          {member.staff_access_enabled ? 'Active' : 'Suspended'}
        </span>
        <h2>{member.full_name || 'Staff member'}</h2>
        <p>{member.email || 'Email unavailable'}</p>
        {member.id === currentUserId && <small>This is you</small>}
      </div>
      <div className="team-controls">
        <label>
          <span>Role</span>
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="checkbox-label">
          <input
            checked={accessEnabled}
            disabled={member.id === currentUserId}
            type="checkbox"
            onChange={(event) => setAccessEnabled(event.target.checked)}
          />
          Staff access enabled
        </label>
        <button className="primary-button" disabled={saving || unchanged} type="button" onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save access'}
        </button>
        {error && <p className="inline-error">{error}</p>}
      </div>
    </article>
  )
}

export default function TeamPage() {
  const { profile, session, user } = useAuth()
  const [staff, setStaff] = useState([])
  const [form, setForm] = useState({ email: '', fullName: '', role: 'inventory_staff' })
  const [status, setStatus] = useState('loading')
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const data = await apiRequest('/api/admin/team', session.access_token)
      setStaff(data.staff)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [session.access_token])

  useEffect(() => {
    if (profile?.role !== 'admin') return undefined
    const timer = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(timer)
  }, [load, profile?.role])

  if (profile?.role !== 'admin') return <Navigate replace to="/access-denied" />

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function invite(event) {
    event.preventDefault()
    setInviting(true)
    setError('')
    setSuccess('')
    try {
      await apiRequest('/api/admin/team/invitations', session.access_token, {
        method: 'POST',
        body: JSON.stringify(form),
      })
      setForm({ email: '', fullName: '', role: 'inventory_staff' })
      setSuccess('Invitation sent. The staff member can set their password from the Supabase email.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setInviting(false)
    }
  }

  return (
    <>
      <header className="admin-header">
        <div><p className="eyebrow">Access control</p><h1>Team</h1><p className="page-intro">Invite staff and grant only the access their work requires.</p></div>
        <span className="environment-badge">{staff.length} staff</span>
      </header>
      <form className="team-invite-panel" onSubmit={(event) => void invite(event)}>
        <div><p className="eyebrow">New staff member</p><h2>Send an invitation</h2></div>
        <div className="team-invite-grid">
          <label><span>Full name *</span><input required maxLength="120" name="fullName" value={form.fullName} onChange={update} /></label>
          <label><span>Email *</span><input required name="email" type="email" value={form.email} onChange={update} /></label>
          <label><span>Role *</span><select name="role" value={form.role} onChange={update}>{Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <button className="primary-button" disabled={inviting} type="submit">{inviting ? 'Sending…' : 'Send invitation'}</button>
        </div>
      </form>
      {success && <p className="notice success">{success}</p>}
      {error && status !== 'error' && <p className="notice warning">{error}</p>}
      {status === 'loading' && <p className="loading-state">Loading staff…</p>}
      {status === 'error' && <div className="error-state"><p>{error}</p><button type="button" onClick={() => void load()}>Try again</button></div>}
      {status === 'ready' && <section className="team-list">{staff.map((member) => <StaffCard currentUserId={user.id} key={`${member.id}-${member.updated_at}`} member={member} onReload={load} session={session} />)}</section>}
    </>
  )
}
