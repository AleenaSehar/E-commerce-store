import { useEffect, useRef } from 'react'
import { useCart } from '../context/cart-context.js'

export default function ProductDialog({ product, onClose }) {
  const dialogRef = useRef(null)
  const { addItem } = useCart()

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
    addItem(product)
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
      <div className="dialog-visual" aria-hidden="true">
        {product.icon}
      </div>
      <p className="eyebrow">Product details</p>
      <h2>{product.name}</h2>
      <p>{product.description}</p>
      <div className="dialog-actions">
        <strong>${product.price.toFixed(2)}</strong>
        <button type="button" onClick={handleAddToCart}>
          Add to cart
        </button>
      </div>
    </dialog>
  )
}
