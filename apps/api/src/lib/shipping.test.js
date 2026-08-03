import { describe, expect, it } from 'vitest'
import { calculateShippingAmount } from './shipping.js'

describe('calculateShippingAmount', () => {
  const rule = { shipping_fee: 250, free_shipping_threshold: 5000 }
  it('charges the configured fee below the threshold', () => expect(calculateShippingAmount(rule, 4999)).toBe(250))
  it('returns free shipping at the threshold', () => expect(calculateShippingAmount(rule, 5000)).toBe(0))
  it('supports rules without free shipping', () => expect(calculateShippingAmount({ shipping_fee: 400, free_shipping_threshold: null }, 10000)).toBe(400))
})
