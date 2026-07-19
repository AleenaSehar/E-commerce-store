const navigation = ['Overview', 'Products', 'Inventory', 'Orders', 'Team']

const summaryCards = [
  { label: 'Products', value: '—', detail: 'Connect the catalog database' },
  { label: 'Low stock', value: '—', detail: 'Set inventory thresholds' },
  { label: 'Open orders', value: '—', detail: 'Add order management' },
]

export default function App() {
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <a className="admin-brand" href="/">
          Soleil &amp; Sage
          <span>Admin portal</span>
        </a>
        <nav aria-label="Admin navigation">
          {navigation.map((item, index) => (
            <button className={index === 0 ? 'active' : ''} key={item} type="button">
              {item}
            </button>
          ))}
        </nav>
        <p className="sidebar-note">Authentication will be added before management tools are enabled.</p>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p className="eyebrow">Store operations</p>
            <h1>Good to see you.</h1>
          </div>
          <span className="environment-badge">Development</span>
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
            <p className="eyebrow">Foundation ready</p>
            <h2>Connect inventory to begin managing the store.</h2>
            <p>
              The admin workspace is isolated from the customer storefront. The
              next phases add Supabase data, secure staff access, and inventory
              workflows.
            </p>
          </div>
          <ol>
            <li><span>01</span> Define the commerce database schema</li>
            <li><span>02</span> Add role-based admin authentication</li>
            <li><span>03</span> Build product and stock management</li>
          </ol>
        </section>
      </main>
    </div>
  )
}
