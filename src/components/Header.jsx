import { Link, NavLink } from 'react-router-dom'
import { categories } from '../data/catalog.js'
import { useCart } from '../context/cart-context.js'

export default function Header() {
  const { itemCount } = useCart()

  return (
    <header className="site-header">
      <div className="page-width header-content">
        <Link className="brand" to="/" aria-label="Soleil and Sage home">
          Soleil &amp; Sage
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          {categories.map((category) => (
            <NavLink key={category.slug} to={`/category/${category.slug}`}>
              {category.name}
            </NavLink>
          ))}
        </nav>

        <div className="cart-summary" aria-label={`${itemCount} items in cart`}>
          <span aria-hidden="true">🛒</span>
          <span>Cart</span>
          <strong>{itemCount}</strong>
        </div>
      </div>
    </header>
  )
}
