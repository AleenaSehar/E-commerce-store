export default function ProductCard({ product, onSelect }) {
  return (
    <article className="product-card">
      <button
        className="product-preview"
        type="button"
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name}`}
      >
        <span aria-hidden="true">{product.icon}</span>
      </button>
      <div className="product-details">
        <div>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
        </div>
        <div className="product-actions">
          <strong>${product.price.toFixed(2)}</strong>
          <button type="button" onClick={() => onSelect(product)}>
            View product
          </button>
        </div>
      </div>
    </article>
  )
}
