import { Link } from 'react-router-dom'
import { useCatalog } from '../context/catalog-context.js'
import { presentCategory } from '../data/categoryPresentation.js'

export default function HomePage() {
  const { categories, error, reload, status } = useCatalog()

  return (
    <>
      <section className="hero">
        <div className="page-width hero-content">
          <p className="eyebrow">A better everyday store</p>
          <h1>Find your next favorite thing.</h1>
          <p className="hero-copy">
            Thoughtful essentials across fashion, footwear, and beauty—all in
            one simple storefront.
          </p>
          <a className="primary-link" href="#categories">Explore categories</a>
        </div>
      </section>

      <section className="page-width section" id="categories">
        <div className="section-heading">
          <div><p className="eyebrow">Shop your way</p><h2>Browse by category</h2></div>
          <p>Start with a collection and discover something made for you.</p>
        </div>

        {status === 'loading' && <div className="catalog-message">Loading collections…</div>}
        {status === 'error' && (
          <div className="catalog-message error-message">
            <p>{error}</p><button type="button" onClick={() => void reload()}>Try again</button>
          </div>
        )}
        {status === 'ready' && categories.length === 0 && (
          <div className="catalog-message">New collections are coming soon.</div>
        )}
        {status === 'ready' && categories.length > 0 && (
          <div className="category-grid">
            {categories.map((rawCategory) => {
              const category = presentCategory(rawCategory)
              return (
                <Link className={`category-card ${category.accent}`} key={category.slug} to={`/category/${category.slug}`}>
                  <span className="category-icon" aria-hidden="true">{category.icon}</span>
                  <div><h3>{category.name}</h3><p>{category.description}</p><span className="text-link">Shop now →</span></div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
