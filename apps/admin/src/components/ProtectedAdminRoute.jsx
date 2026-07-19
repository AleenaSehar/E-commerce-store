import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'

export default function ProtectedAdminRoute() {
  const { status, hasAdminAccess } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <div className="full-page-message">Verifying your staff session…</div>
  }

  if (status === 'error') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  if (status !== 'authenticated') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  if (!hasAdminAccess) {
    return <Navigate replace to="/access-denied" />
  }

  return <Outlet />
}
