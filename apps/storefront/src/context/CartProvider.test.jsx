// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import CartProvider from './CartProvider.jsx'
import { useCart } from './cart-context.js'

const product = {
  id: 'product-1',
  variantId: 'variant-1',
  name: 'Everyday Runner',
  variantName: 'Standard',
  sku: 'SHO-RUN-001',
  icon: '👟',
  price: 14000,
  currency: 'PKR',
  availableQuantity: 2,
}

describe('CartProvider', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('adds products, limits quantity to stock, and calculates totals', () => {
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider })

    act(() => {
      result.current.addItem(product)
      result.current.addItem(product)
      result.current.addItem(product)
    })

    expect(result.current.itemCount).toBe(2)
    expect(result.current.subtotal).toBe(28000)
    expect(result.current.items[0].quantity).toBe(2)
  })

  it('updates, removes, and clears cart items', () => {
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider })

    act(() => result.current.addItem(product))
    act(() => result.current.updateQuantity(product.variantId, 2))
    expect(result.current.itemCount).toBe(2)

    act(() => result.current.removeItem(product.variantId))
    expect(result.current.items).toEqual([])

    act(() => result.current.addItem(product))
    act(() => result.current.clearCart())
    expect(result.current.itemCount).toBe(0)
  })
})
