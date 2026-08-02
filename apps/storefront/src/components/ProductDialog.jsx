import { useEffect, useRef } from 'react'
import { useCart } from '../context/cart-context.js'
import { formatMoney } from '../lib/money.js'

export default function ProductDialog({ product, onClose }) {
  const dialogRef = useRef(null)
  const { addItem } = useCart()
  const isAvailable = product.availableQuantity > 0 && product.defaultVariant

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()

    function handleClose() {
      onClose()
    }

    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

  function handleAddToCart() {
    if (!isAvailable) {
      return
    }

    addItem({
      ...product,
      variantId: product.defaultVariant.id,
      sku: product.defaultVariant.sku,
      variantName: product.defaultVariant.name,
      availableQuantity: product.defaultVariant.availableQuantity,
    })
    dialogRef.current.close()
  }

  return (
    <dialog className="product-dialog" ref={dialogRef}>
      <button
        className="dialog-close"
        type="button"
        onClick={() => dialogRef.current.close()}
        aria-label="Close product details"
      >
        ×
      </button>
      <div className="dialog-visual">
        {product.imageUrl
          ? <img alt={product.imageAlt} src={product.imageUrl} />
          : <span aria-hidden="true">{product.icon}</span>}
      </div>
      <p className="eyebrow">Product details</p>
      <h2>{product.name}</h2>
      <p>{product.description}</p>
      <div className="dialog-actions">
        <div>
          <strong>{product.price === null ? 'Unavailable' : formatMoney(product.price, product.currency)}</strong>
          <span className={`availability ${isAvailable ? 'in-stock' : 'sold-out'}`}>
            {isAvailable ? `${product.availableQuantity} available` : 'Sold out'}
          </span>
        </div>
        <button disabled={!isAvailable} type="button" onClick={handleAddToCart}>
          {isAvailable ? 'Add to cart' : 'Sold out'}
        </button>
      </div>
    </dialog>
  )
}
