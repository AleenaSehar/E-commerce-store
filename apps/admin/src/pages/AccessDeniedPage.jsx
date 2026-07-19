import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'

export default function AccessDeniedPage() {
  const { status, hasAdminAccess, user, signOut } = useAuth()

  if (status === 'loading') {
    return <div className="full-page-message">Verifying your staff role…</div>
  }

  if (status !== 'authenticated') {
    return <Navigate replace to="/login" />
  }

  if (status === 'authenticated' && hasAdminAccess) {
    return <Navigate replace to="/" />
  }

  return (
    <main className="status-page">
      <p className="eyebrow">Access denied</p>
      <h1>This account is not assigned to the admin team.</h1>
      <p>
        {user?.email || 'Your account'} is authenticated, but it does not have
        an inventory, manager, or administrator role.
      </p>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </main>
  )
}
