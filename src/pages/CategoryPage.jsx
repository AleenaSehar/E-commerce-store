import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import ProductDialog from '../components/ProductDialog.jsx'
import { getCategory, getProductsByCategory } from '../data/catalog.js'

export default function CategoryPage() {
  const { categorySlug } = useParams()
  const [selectedProduct, setSelectedProduct] = useState(null)
  const closeDialog = useCallback(() => setSelectedProduct(null), [])
  const category = getCategory(categorySlug)

  if (!category) {
    return (
      <section className="page-width empty-state">
        <p className="eyebrow">Category not found</p>
        <h1>That collection does not exist.</h1>
        <Link className="primary-link" to="/">
          Return home
        </Link>
      </section>
    )
  }

  const categoryProducts = getProductsByCategory(categorySlug)

  return (
    <section className="page-width section catalog-page">
      <Link className="back-link" to="/">
        ← All categories
      </Link>
      <div className="catalog-heading">
        <span className={`catalog-icon ${category.accent}`} aria-hidden="true">
          {category.icon}
        </span>
        <div>
          <p className="eyebrow">Collection</p>
          <h1>{category.name}</h1>
          <p>{category.description}</p>
        </div>
      </div>

      <div className="product-grid">
        {categoryProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onSelect={setSelectedProduct}
          />
        ))}
      </div>

      {selectedProduct && (
        <ProductDialog product={selectedProduct} onClose={closeDialog} />
      )}
    </section>
  )
}
