import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

export default function DashboardPage() {
  const { session } = useAuth()
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')

  const loadSummary = useCallback(async () => {
    setError('')
    try {
      setSummary(await apiRequest('/api/admin/summary', session.access_token))
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadSummary(), 0)
    return () => window.clearTimeout(timer)
  }, [loadSummary])

  const cards = [
    { label: 'Products', value: summary?.productCount ?? '—', detail: 'Active and draft catalog', to: '/products' },
    { label: 'Low stock', value: summary?.lowStockCount ?? '—', detail: 'At or below threshold', to: '/inventory' },
    { label: 'Open orders', value: summary?.openOrderCount ?? '—', detail: 'Pending fulfillment' },
  ]

  return (
    <>
      <header className="admin-header">
        <div>
          <p className="eyebrow">Store operations</p>
          <h1>Good to see you.</h1>
        </div>
        <span className="environment-badge">Live data</span>
      </header>

      {error && <p className="notice error-notice">{error}. Make sure the local API is running.</p>}

      <section className="summary-grid" aria-label="Store summary">
        {cards.map((card) => {
          const content = (
            <article className="summary-card">
              <p>{card.label}</p>
              <strong>{card.value}</strong>
              <span>{card.detail}</span>
            </article>
          )
          return card.to ? <Link className="summary-link" key={card.label} to={card.to}>{content}</Link> : <div key={card.label}>{content}</div>
        })}
      </section>

      <section className="setup-panel">
        <div>
          <p className="eyebrow">Inventory connected</p>
          <h2>Catalog and stock controls are live.</h2>
          <p>
            Product visibility, featured placement, current availability, and manual
            stock adjustments now flow through the secured API with audit history.
          </p>
        </div>
        <ol>
          <li><span>01</span> Authentication and staff role verification</li>
          <li><span>02</span> Product and inventory management</li>
          <li><span>03</span> Order operations and audit history</li>
        </ol>
      </section>
    </>
  )
}
