import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { getRecentOrders, rememberOrder } from '../lib/recentOrders.js'

const fulfillmentSteps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered']

export default function TrackOrderPage() {
  const location = useLocation()
  const [form, setForm] = useState({
    orderNumber: location.state?.orderNumber || '',
    email: location.state?.email || '',
  })
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recentOrders, setRecentOrders] = useState(getRecentOrders)

  async function trackOrder(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setOrder(null)

    try {
      const data = await apiRequest('/api/orders/track', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      setOrder(data.order)
      rememberOrder({
        orderNumber: data.order.orderNumber,
        email: form.email.trim().toLowerCase(),
        placedAt: data.order.placedAt,
      })
      setRecentOrders(getRecentOrders())
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const activeStep = order ? fulfillmentSteps.indexOf(order.status) : -1

  return (
    <section className="page-width section tracking-page">
      <div className="section-heading">
        <div><p className="eyebrow">Order status</p><h2>Track your order</h2></div>
        <p>Use the order number from checkout and the same email address used to place it.</p>
      </div>
      <form className="tracking-form" onSubmit={(event) => void trackOrder(event)}>
        <label>Order number <span aria-hidden="true">*</span><input required name="orderNumber" placeholder="SS-YYYYMMDD-000000" value={form.orderNumber} onChange={(event) => setForm({ ...form, orderNumber: event.target.value.toUpperCase() })} /></label>
        <label>Checkout email <span aria-hidden="true">*</span><input required name="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <button className="primary-link" disabled={loading} type="submit">{loading ? 'Checking…' : 'Track order'}</button>
      </form>
      {recentOrders.length > 0 && (
        <section className="recent-orders">
          <div><p className="eyebrow">This device</p><h3>Recent orders</h3></div>
          <div className="recent-order-list">
            {recentOrders.map((recentOrder) => (
              <button key={recentOrder.orderNumber} type="button" onClick={() => setForm({ orderNumber: recentOrder.orderNumber, email: recentOrder.email })}>
                <strong>{recentOrder.orderNumber}</strong>
                <span>{new Date(recentOrder.placedAt).toLocaleDateString()} · Use saved checkout email</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {error && <p className="tracking-error">{error}</p>}
      {order && (
        <section className="tracking-result">
          <header><div><p className="eyebrow">{order.orderNumber}</p><h2>{order.status === 'cancelled' ? 'This order was cancelled.' : 'Your order is safely recorded.'}</h2></div><span className={`customer-order-status ${order.status}`}>{order.status}</span></header>
          {order.status === 'cancelled' ? (
            <p className="cancelled-message">The inventory reservation has been released. Contact the store if you need further help.</p>
          ) : (
            <ol className="tracking-timeline">
              {fulfillmentSteps.map((step, index) => <li className={index <= activeStep ? 'complete' : ''} key={step}><span>{index < activeStep ? '✓' : index + 1}</span><strong>{step}</strong></li>)}
            </ol>
          )}
          <div className="tracking-summary">
            <div><span>Placed</span><strong>{new Date(order.placedAt).toLocaleString()}</strong></div>
            <div><span>Payment</span><strong>{order.paymentMethod === 'cash_on_delivery' && order.paymentStatus === 'pending' ? 'Due on delivery' : order.paymentStatus}</strong></div>
            <div><span>Total</span><strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: order.currency }).format(order.grandTotal)}</strong></div>
          </div>
          <ul className="tracked-items">{order.items.map((item, index) => <li key={`${item.productName}-${index}`}><span>{item.productName} · {item.variantName}</span><strong>× {item.quantity}</strong></li>)}</ul>
        </section>
      )}
    </section>
  )
}
