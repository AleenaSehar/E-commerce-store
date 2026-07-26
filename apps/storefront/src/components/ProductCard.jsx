import { formatMoney } from '../lib/money.js'

export default function ProductCard({ product, onSelect }) {
  const isAvailable = product.availableQuantity > 0 && product.defaultVariant

  return (
    <article className="product-card">
      <button
        className="product-preview"
        type="button"
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name}`}
      >
        {product.imageUrl
          ? <img alt={product.imageAlt} src={product.imageUrl} />
          : <span aria-hidden="true">{product.icon}</span>}
      </button>
      <div className="product-details">
        <div>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
        </div>
        <div className="product-actions">
          <div>
            <strong>{product.price === null ? 'Unavailable' : formatMoney(product.price, product.currency)}</strong>
            <span className={`availability ${isAvailable ? 'in-stock' : 'sold-out'}`}>
              {isAvailable ? `${product.availableQuantity} available` : 'Sold out'}
            </span>
          </div>
          <button type="button" onClick={() => onSelect(product)}>
            View product
          </button>
        </div>
      </div>
    </article>
  )
}
