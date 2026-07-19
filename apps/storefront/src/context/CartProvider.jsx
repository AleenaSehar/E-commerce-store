import { useMemo, useState } from 'react'
import { CartContext } from './cart-context.js'

export default function CartProvider({ children }) {
  const [items, setItems] = useState([])

  function addItem(product) {
    setItems((currentItems) => [...currentItems, product])
  }

  const value = useMemo(
    () => ({ items, itemCount: items.length, addItem }),
    [items],
  )

  return <CartContext value={value}>{children}</CartContext>
}
