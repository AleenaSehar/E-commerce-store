import { Link } from 'react-router-dom'
import { categories } from '../data/catalog.js'

export default function HomePage() {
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
          <a className="primary-link" href="#categories">
            Explore categories
          </a>
        </div>
      </section>

      <section className="page-width section" id="categories">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Shop your way</p>
            <h2>Browse by category</h2>
          </div>
          <p>Start with a collection and discover something made for you.</p>
        </div>

        <div className="category-grid">
          {categories.map((category) => (
            <Link
              className={`category-card ${category.accent}`}
              key={category.slug}
              to={`/category/${category.slug}`}
            >
              <span className="category-icon" aria-hidden="true">
                {category.icon}
              </span>
              <div>
                <h3>{category.name}</h3>
                <p>{category.description}</p>
                <span className="text-link">Shop now →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
