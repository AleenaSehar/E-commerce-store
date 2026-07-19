import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const adjustmentDefaults = { variantId: '', quantityChange: '', movementType: 'adjustment', notes: '' }

export default function InventoryPage() {
  const { session } = useAuth()
  const [items, setItems] = useState([])
  const [movements, setMovements] = useState([])
  const [form, setForm] = useState(adjustmentDefaults)
  const [status, setStatus] = useState('loading')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadInventory = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [inventoryData, movementData] = await Promise.all([
        apiRequest('/api/admin/inventory', session.access_token),
        apiRequest('/api/admin/inventory-movements?limit=12', session.access_token),
      ])
      setItems(inventoryData.inventory)
      setMovements(movementData.movements)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadInventory(), 0)
    return () => window.clearTimeout(timer)
  }, [loadInventory])

  const lowStockCount = useMemo(
    () => items.filter((item) => item.inventory.available_quantity <= item.inventory.low_stock_threshold).length,
    [items],
  )

  function selectVariant(item) {
    setForm({ ...adjustmentDefaults, variantId: item.id })
    setError('')
    document.querySelector('#adjust-stock')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function submitAdjustment(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      await apiRequest(`/api/admin/inventory/${form.variantId}/adjustments`, session.access_token, {
        method: 'POST',
        body: JSON.stringify({
          quantityChange: Number(form.quantityChange),
          movementType: form.movementType,
          notes: form.notes,
        }),
      })
      setForm(adjustmentDefaults)
      await loadInventory()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <p className="eyebrow">Stock control</p>
          <h1>Inventory</h1>
          <p className="page-intro">Review availability and record every manual stock change.</p>
        </div>
        <span className={`environment-badge ${lowStockCount > 0 ? 'warning' : ''}`}>
          {lowStockCount} low stock
        </span>
      </header>

      {status === 'loading' && <p className="loading-state">Loading inventory…</p>}
      {status === 'error' && (
        <div className="error-state">
          <p>{error}</p>
          <button type="button" onClick={() => void loadInventory()}>Try again</button>
        </div>
      )}
      {status === 'ready' && (
        <>
          <section className="inventory-table-wrap">
            <table className="inventory-table">
              <thead><tr><th>Product</th><th>SKU</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Status</th><th /></tr></thead>
              <tbody>
                {items.map((item) => {
                  const lowStock = item.inventory.available_quantity <= item.inventory.low_stock_threshold
                  return (
                    <tr key={item.id}>
                      <td><strong>{item.product.name}</strong><span>{item.name}</span></td>
                      <td><code>{item.sku}</code></td>
                      <td>{item.inventory.quantity_on_hand}</td>
                      <td>{item.inventory.quantity_reserved}</td>
                      <td>{item.inventory.available_quantity}</td>
                      <td><span className={`stock-status ${lowStock ? 'low' : 'healthy'}`}>{lowStock ? 'Low stock' : 'Healthy'}</span></td>
                      <td><button className="text-button" type="button" onClick={() => selectVariant(item)}>Adjust</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>

          <section className="inventory-panels">
            <form className="adjustment-form" id="adjust-stock" onSubmit={(event) => void submitAdjustment(event)}>
              <div><p className="eyebrow">New movement</p><h2>Adjust stock</h2></div>
              <label>Variant<select required value={form.variantId} onChange={(event) => setForm({ ...form, variantId: event.target.value })}><option value="">Select a variant</option>{items.map((item) => <option key={item.id} value={item.id}>{item.product.name} — {item.sku}</option>)}</select></label>
              <div className="form-row">
                <label>Quantity change<input required type="number" value={form.quantityChange} placeholder="e.g. 10 or -2" onChange={(event) => setForm({ ...form, quantityChange: event.target.value })} /></label>
                <label>Reason type<select value={form.movementType} onChange={(event) => setForm({ ...form, movementType: event.target.value })}><option value="adjustment">Correction</option><option value="purchase">Purchase received</option><option value="return">Customer return</option><option value="damage">Damaged stock</option></select></label>
              </div>
              <label>Notes<textarea required maxLength="500" rows="3" value={form.notes} placeholder="Why is this stock changing?" onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
              {error && <p className="inline-error">{error}</p>}
              <button className="primary-button" disabled={submitting} type="submit">{submitting ? 'Recording…' : 'Record adjustment'}</button>
            </form>

            <section className="movement-history">
              <div><p className="eyebrow">Audit trail</p><h2>Recent movements</h2></div>
              <ol>
                {movements.map((movement) => (
                  <li key={movement.id}>
                    <div><strong>{movement.variant.product.name}</strong><span>{movement.variant.sku} · {movement.movement_type.replaceAll('_', ' ')}</span></div>
                    <div className={movement.quantity_change > 0 ? 'positive' : 'negative'}>{movement.quantity_change > 0 ? '+' : ''}{movement.quantity_change}<small>{movement.quantity_after} after</small></div>
                  </li>
                ))}
              </ol>
            </section>
          </section>
        </>
      )}
    </>
  )
}
