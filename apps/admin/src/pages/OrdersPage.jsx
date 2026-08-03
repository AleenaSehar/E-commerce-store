import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const nextStatuses = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  refunded: [],
}

function money(value, currency = 'PKR') {
  return new Intl.NumberFormat(currency === 'PKR' ? 'en-PK' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: currency === 'PKR' ? 'narrowSymbol' : 'symbol',
    maximumFractionDigits: currency === 'PKR' ? 0 : 2,
  }).format(Number(value))
}

function OrderDetail({ canManage, onChanged, order, session }) {
  const [updating, setUpdating] = useState('')
  const [error, setError] = useState('')
  const address = order.shipping_address

  async function changeStatus(status) {
    setUpdating(status)
    setError('')
    try {
      await apiRequest(`/api/admin/orders/${order.id}/status`, session.access_token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await onChanged(order.id)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUpdating('')
    }
  }

  return (
    <section className="order-detail">
      <header>
        <div><p className="eyebrow">Order detail</p><h2>{order.order_number}</h2></div>
        <span className={`order-status ${order.status}`}>{order.status}</span>
      </header>
      <div className="order-meta-grid">
        <div><span>Customer</span><strong>{order.customer_email}</strong></div>
        <div><span>Placed</span><strong>{new Date(order.placed_at || order.created_at).toLocaleString()}</strong></div>
        <div><span>Payment</span><strong>{order.payment_method === 'cash_on_delivery' ? 'Cash on delivery' : order.payment_method} · {order.payment_status === 'pending' ? 'due' : order.payment_status}</strong></div>
        <div><span>Total</span><strong>{money(order.grand_total, order.currency)}</strong></div>
        <div><span>Subtotal</span><strong>{money(order.subtotal, order.currency)}</strong></div>
        <div><span>Discount</span><strong>{order.discount_total > 0 ? `−${money(order.discount_total, order.currency)}` : 'None'}</strong></div>
        <div><span>Shipping</span><strong>{order.shipping_total > 0 ? money(order.shipping_total, order.currency) : 'Free'}</strong></div>
        <div><span>Tax</span><strong>{order.tax_total > 0 ? money(order.tax_total, order.currency) : 'None'}</strong></div>
      </div>
      <div className="order-detail-columns">
        <div>
          <h3>Items</h3>
          <ol className="order-items-list">
            {order.items.map((item) => (
              <li key={item.id}>
                <div><strong>{item.product_name}</strong><span>{item.variant_name} · {item.sku}</span></div>
                <div><span>{item.quantity} × {money(item.unit_price, order.currency)}</span><strong>{money(item.line_total, order.currency)}</strong></div>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3>Ship to</h3>
          <address>
            <strong>{address.recipient_name}</strong>
            <span>{address.phone}</span>
            <span>{address.line_1}</span>
            {address.line_2 && <span>{address.line_2}</span>}
            <span>{address.city}, {address.region}</span>
            {address.postal_code && <span>{address.postal_code}</span>}
            <span>{address.country_code}</span>
          </address>
        </div>
      </div>
      {canManage && nextStatuses[order.status]?.length > 0 && (
        <div className="order-actions">
          <span>Move order to</span>
          {nextStatuses[order.status].map((status) => (
            <button className={status === 'cancelled' ? 'danger-button' : 'primary-button'} disabled={Boolean(updating)} key={status} type="button" onClick={() => void changeStatus(status)}>
              {updating === status ? 'Updating…' : status}
            </button>
          ))}
        </div>
      )}
      {error && <p className="inline-error">{error}</p>}
    </section>
  )
}

export default function OrdersPage() {
  const { profile, session } = useAuth()
  const [orders, setOrders] = useState([])
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const canManage = profile?.role === 'manager' || profile?.role === 'admin'

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.set('status', statusFilter)
      if (search.trim()) params.set('search', search.trim())
      const data = await apiRequest(`/api/admin/orders?${params}`, session.access_token)
      setOrders(data.orders)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [search, session.access_token, statusFilter])

  const loadOrder = useCallback(async (orderId) => {
    const data = await apiRequest(`/api/admin/orders/${orderId}`, session.access_token)
    setSelectedOrder(data.order)
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadOrders(), 0)
    return () => window.clearTimeout(timer)
  }, [loadOrders])

  async function refreshAfterChange(orderId) {
    await Promise.all([loadOrders(), loadOrder(orderId)])
  }

  return (
    <>
      <header className="admin-header">
        <div><p className="eyebrow">Fulfillment</p><h1>Orders</h1><p className="page-intro">Review pending orders and move them safely through fulfillment.</p></div>
        <span className="environment-badge">{orders.length} shown</span>
      </header>
      <section className="order-filters">
        <label>Search<input value={search} placeholder="Order number or email" onChange={(event) => setSearch(event.target.value)} /></label>
        <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{Object.keys(nextStatuses).map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
      </section>
      {error && <p className="notice error-notice">{error}</p>}
      {loading ? <p className="loading-state">Loading orders…</p> : (
        <div className="orders-layout">
          <section className="orders-table-wrap">
            {orders.length === 0 ? <p className="orders-empty">No matching orders.</p> : (
              <table className="orders-table">
                <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Items</th><th>Total</th><th /></tr></thead>
                <tbody>{orders.map((order) => <tr className={selectedOrder?.id === order.id ? 'selected' : ''} key={order.id}><td><strong>{order.order_number}</strong><span>{new Date(order.created_at).toLocaleDateString()}</span></td><td>{order.customer_email}</td><td><span className={`order-status ${order.status}`}>{order.status}</span></td><td>{order.itemCount}</td><td>{money(order.grand_total, order.currency)}</td><td><button className="text-button" type="button" onClick={() => void loadOrder(order.id)}>View</button></td></tr>)}</tbody>
              </table>
            )}
          </section>
          {selectedOrder && <OrderDetail canManage={canManage} order={selectedOrder} session={session} onChanged={refreshAfterChange} />}
        </div>
      )}
    </>
  )
}
