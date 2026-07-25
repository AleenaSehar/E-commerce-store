import { useEffect, useMemo, useState } from 'react'
import { CartContext } from './cart-context.js'

const storageKey = 'soleil-and-sage-cart-v2'

function loadStoredItems() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    return Array.isArray(parsed)
      ? parsed.filter(
          (item) =>
            typeof item.variantId === 'string' &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0,
        )
      : []
  } catch {
    return []
  }
}

export default function CartProvider({ children }) {
  const [items, setItems] = useState(loadStoredItems)

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(items))
  }, [items])

  function addItem(product) {
    setItems((currentItems) => {
      const existing = currentItems.find((item) => item.variantId === product.variantId)
      if (existing) {
        return currentItems.map((item) =>
          item.variantId === product.variantId
            ? { ...item, quantity: Math.min(item.quantity + 1, item.availableQuantity) }
            : item,
        )
      }

      return [
        ...currentItems,
        {
          variantId: product.variantId,
          productId: product.id,
          productName: product.name,
          variantName: product.variantName,
          sku: product.sku,
          icon: product.icon,
          price: product.price,
          currency: product.currency,
          availableQuantity: product.availableQuantity,
          quantity: 1,
        },
      ]
    })
  }

  function updateQuantity(variantId, quantity) {
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.availableQuantity)) }
          : item,
      ),
    )
  }

  function removeItem(variantId) {
    setItems((currentItems) => currentItems.filter((item) => item.variantId !== variantId))
  }

  function clearCart() {
    setItems([])
  }

  const value = useMemo(
    () => ({
      items,
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      subtotal: items.reduce((total, item) => total + item.price * item.quantity, 0),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items],
  )

  return <CartContext value={value}>{children}</CartContext>
}
