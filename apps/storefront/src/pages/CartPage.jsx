import { Link } from 'react-router-dom'
import { useCart } from '../context/cart-context.js'
import { formatMoney } from '../lib/money.js'

export default function CartPage() {
  const { items, removeItem, subtotal, updateQuantity } = useCart()

  if (items.length === 0) {
    return (
      <section className="page-width empty-state">
        <p className="eyebrow">Your cart</p>
        <h1>Your cart is ready for something lovely.</h1>
        <Link className="primary-link" to="/">Browse collections</Link>
      </section>
    )
  }

  return (
    <section className="page-width section cart-page">
      <div className="section-heading">
        <div><p className="eyebrow">Your selection</p><h2>Shopping cart</h2></div>
        <p>{items.length} unique item{items.length === 1 ? '' : 's'}</p>
      </div>

      <div className="cart-layout">
        <div className="cart-items">
          {items.map((item) => (
            <article className="cart-item" key={item.variantId}>
              <div className="cart-item-icon" aria-hidden="true">{item.icon}</div>
              <div className="cart-item-copy">
                <h2>{item.productName}</h2>
                <p>{item.variantName} · {item.sku}</p>
                <button type="button" onClick={() => removeItem(item.variantId)}>Remove</button>
              </div>
              <label className="quantity-control">
                Quantity
                <select value={item.quantity} onChange={(event) => updateQuantity(item.variantId, Number(event.target.value))}>
                  {Array.from({ length: Math.min(item.availableQuantity, 20) }, (_, index) => index + 1).map((quantity) => <option key={quantity} value={quantity}>{quantity}</option>)}
                </select>
              </label>
              <strong>{formatMoney(item.price * item.quantity, item.currency)}</strong>
            </article>
          ))}
        </div>

        <aside className="order-summary">
          <p className="eyebrow">Order summary</p>
          <div><span>Subtotal</span><strong>{formatMoney(subtotal, items[0]?.currency)}</strong></div>
          <div><span>Shipping</span><span>From PKR 250 · free over PKR 5,000</span></div>
          <p>Final prices and availability are verified securely when you place the order.</p>
          <Link className="primary-link" to="/checkout">Continue to checkout</Link>
        </aside>
      </div>
    </section>
  )
}
