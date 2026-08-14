import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'

const navigation = [
  { label: 'Overview', to: '/' },
  { label: 'Products', to: '/products' },
  { label: 'Categories', to: '/categories' },
  { label: 'Discounts', to: '/discounts' },
  { label: 'Shipping', to: '/shipping' },
  { label: 'Taxes', to: '/taxes' },
  { label: 'Inventory', to: '/inventory' },
  { label: 'Orders', to: '/orders' },
  { label: 'Team', to: '/team', adminOnly: true },
]

export default function AdminLayout() {
  const { profile, user, signOut } = useAuth()

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <NavLink className="admin-brand" to="/">
          Soleil &amp; Sage
          <span>Admin portal</span>
        </NavLink>
        <nav aria-label="Admin navigation">
          {navigation.filter((item) => !item.adminOnly || profile?.role === 'admin').map((item) =>
            item.disabled ? (
              <span className="disabled-nav" key={item.label}>
                {item.label}
                <small>Soon</small>
              </span>
            ) : (
              <NavLink key={item.label} to={item.to}>
                {item.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="staff-summary">
          <strong>{profile?.full_name || user?.email}</strong>
          <span>{profile?.role.replaceAll('_', ' ')}</span>
          <button type="button" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  )
}
