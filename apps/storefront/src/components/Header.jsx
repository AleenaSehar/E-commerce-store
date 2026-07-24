import { Link, NavLink } from 'react-router-dom'
import { useCart } from '../context/cart-context.js'
import { useCatalog } from '../context/catalog-context.js'
import { useAuth } from '../auth/auth-context.js'

export default function Header() {
  const { itemCount } = useCart()
  const { categories } = useCatalog()
  const { user } = useAuth()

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
          <NavLink to="/track-order">Track order</NavLink>
        </nav>

        <div className="header-actions">
          <Link className="account-link" to={user ? '/account' : '/sign-in'}>
            {user ? 'My orders' : 'Sign in'}
          </Link>
          <Link className="cart-summary" to="/cart" aria-label={`${itemCount} items in cart`}>
            <span aria-hidden="true">🛒</span><span>Cart</span><strong>{itemCount}</strong>
          </Link>
        </div>
      </div>
    </header>
  )
}
