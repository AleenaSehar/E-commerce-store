const summaryCards = [
  { label: 'Products', value: '—', detail: 'Connect the catalog API' },
  { label: 'Low stock', value: '—', detail: 'Add inventory workflows' },
  { label: 'Open orders', value: '—', detail: 'Add order management' },
]

export default function DashboardPage() {
  return (
    <>
      <header className="admin-header">
        <div>
          <p className="eyebrow">Store operations</p>
          <h1>Good to see you.</h1>
        </div>
        <span className="environment-badge">Authenticated</span>
      </header>

      <section className="summary-grid" aria-label="Store summary">
        {summaryCards.map((card) => (
          <article className="summary-card" key={card.label}>
            <p>{card.label}</p>
            <strong>{card.value}</strong>
            <span>{card.detail}</span>
          </article>
        ))}
      </section>

      <section className="setup-panel">
        <div>
          <p className="eyebrow">Staff access secured</p>
          <h2>Your admin session and role are verified.</h2>
          <p>
            Product and inventory workflows are intentionally still disabled.
            They will be introduced through the secured API in the next phase.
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
