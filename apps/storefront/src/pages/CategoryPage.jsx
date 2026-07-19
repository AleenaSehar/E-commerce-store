import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import ProductDialog from '../components/ProductDialog.jsx'
import { presentCategory } from '../data/categoryPresentation.js'
import { catalogRequest } from '../lib/api.js'

export default function CategoryPage() {
  const { categorySlug } = useParams()
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [state, setState] = useState({ status: 'loading', category: null, products: [], error: '' })
  const closeDialog = useCallback(() => setSelectedProduct(null), [])

  const loadCategory = useCallback(async (signal) => {
    setState({ status: 'loading', category: null, products: [], error: '' })
    try {
      const data = await catalogRequest(`/categories/${encodeURIComponent(categorySlug)}`, signal)
      setState({ status: 'ready', category: presentCategory(data.category), products: data.products, error: '' })
    } catch (error) {
      if (error.name !== 'AbortError') {
        setState({ status: error.status === 404 ? 'not-found' : 'error', category: null, products: [], error: error.message })
      }
    }
  }, [categorySlug])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => void loadCategory(controller.signal), 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [loadCategory])

  if (state.status === 'loading') {
    return <section className="page-width empty-state"><p className="eyebrow">Collection</p><h1>Loading products…</h1></section>
  }

  if (state.status === 'not-found') {
    return <section className="page-width empty-state"><p className="eyebrow">Category not found</p><h1>That collection does not exist.</h1><Link className="primary-link" to="/">Return home</Link></section>
  }

  if (state.status === 'error') {
    return <section className="page-width empty-state"><p className="eyebrow">Catalog unavailable</p><h1>We could not load this collection.</h1><p>{state.error}</p><button className="primary-link" type="button" onClick={() => void loadCategory()}>Try again</button></section>
  }

  const { category, products } = state

  return (
    <section className="page-width section catalog-page">
      <Link className="back-link" to="/">← All categories</Link>
      <div className="catalog-heading">
        <span className={`catalog-icon ${category.accent}`} aria-hidden="true">{category.icon}</span>
        <div><p className="eyebrow">Collection</p><h1>{category.name}</h1><p>{category.description}</p></div>
      </div>

      {products.length === 0 ? <div className="catalog-message">Products for this collection are coming soon.</div> : (
        <div className="product-grid">
          {products.map((product) => <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />)}
        </div>
      )}

      {selectedProduct && <ProductDialog product={selectedProduct} onClose={closeDialog} />}
    </section>
  )
}
