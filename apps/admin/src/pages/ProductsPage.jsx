import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

function ProductRow({ product, canEdit, onSaved }) {
  const { session } = useAuth()
  const [status, setStatus] = useState(product.status)
  const [isFeatured, setIsFeatured] = useState(product.is_featured)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const hasChanges = status !== product.status || isFeatured !== product.is_featured

  async function saveProduct() {
    setSaving(true)
    setError('')

    try {
      const { product: savedProduct } = await apiRequest(
        `/api/admin/products/${product.id}`,
        session.access_token,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, isFeatured }),
        },
      )
      onSaved(savedProduct)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="product-row">
      <div className="product-identity">
        <span className="product-category">{product.category?.name || 'Uncategorized'}</span>
        <h2>{product.name}</h2>
        <p>{product.description || 'No description added.'}</p>
      </div>
      <div className="product-metrics">
        <span>{product.variants.length} variant{product.variants.length === 1 ? '' : 's'}</span>
        <span>
          {product.variants.reduce(
            (total, variant) => total + (variant.inventory?.quantity_on_hand ?? 0),
            0,
          )}{' '}
          units
        </span>
      </div>
      <div className="product-controls">
        <label>
          Status
          <select disabled={!canEdit || saving} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="checkbox-label">
          <input
            checked={isFeatured}
            disabled={!canEdit || saving}
            type="checkbox"
            onChange={(event) => setIsFeatured(event.target.checked)}
          />
          Featured
        </label>
        {canEdit && (
          <button disabled={!hasChanges || saving} type="button" onClick={() => void saveProduct()}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        )}
        {error && <p className="inline-error">{error}</p>}
      </div>
    </article>
  )
}

export default function ProductsPage() {
  const { profile, session } = useAuth()
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const canEdit = profile?.role === 'manager' || profile?.role === 'admin'

  const loadProducts = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const data = await apiRequest('/api/admin/products', session.access_token)
      setProducts(data.products)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProducts(), 0)
    return () => window.clearTimeout(timer)
  }, [loadProducts])

  function updateProduct(savedProduct) {
    setProducts((current) =>
      current.map((product) =>
        product.id === savedProduct.id ? { ...product, ...savedProduct } : product,
      ),
    )
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1>Products</h1>
          <p className="page-intro">Control product visibility and featured placement.</p>
        </div>
        <span className="environment-badge">{products.length} products</span>
      </header>

      {!canEdit && <p className="notice">Your role has read-only product access.</p>}
      {status === 'loading' && <p className="loading-state">Loading products…</p>}
      {status === 'error' && (
        <div className="error-state">
          <p>{error}</p>
          <button type="button" onClick={() => void loadProducts()}>Try again</button>
        </div>
      )}
      {status === 'ready' && (
        <section className="data-list" aria-label="Products">
          {products.map((product) => (
            <ProductRow key={product.id} product={product} canEdit={canEdit} onSaved={updateProduct} />
          ))}
        </section>
      )}
    </>
  )
}
