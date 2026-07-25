import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const money = (value, currency) => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency,
}).format(Number(value))

export default function AccountPage() {
  const { loading: authLoading, session, signOut, user } = useAuth()
  const location = useLocation()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session) return

    const controller = new AbortController()
    void apiRequest('/api/orders/mine', {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).then((data) => setOrders(data.orders))
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [session])

  if (authLoading) return <section className="page-width empty-state"><p>Loading your account…</p></section>
  if (!user) return <Navigate replace state={{ from: location.pathname }} to="/sign-in" />

  return (
    <section className="page-width section account-page">
      <div className="account-heading">
        <div><p className="eyebrow">Your account</p><h1>My orders</h1><p>{user.email}</p></div>
        <button className="secondary-link" type="button" onClick={() => void signOut()}>Sign out</button>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading ? <p>Loading orders…</p> : orders.length === 0 ? (
        <div className="account-empty"><h2>No account orders yet</h2><p>Orders placed while signed in will appear here automatically.</p><Link className="primary-link" to="/">Start shopping</Link></div>
      ) : (
        <div className="customer-orders">
          {orders.map((order) => (
            <article className="customer-order-card" key={order.id}>
              <div><strong>{order.order_number}</strong><span>{new Date(order.created_at).toLocaleDateString()}</span></div>
              <span className={`order-status ${order.status}`}>{order.status}</span>
              <strong>{money(order.grand_total, order.currency)}</strong>
              <p className="customer-payment-method">Cash on delivery · {order.payment_status === 'pending' ? 'due on delivery' : order.payment_status}</p>
              <ul>{order.items.map((item) => <li key={item.id}>{item.product_name} · {item.variant_name} × {item.quantity}</li>)}</ul>
              <Link state={{ orderNumber: order.order_number, email: user.email }} to="/track-order">View tracking</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
