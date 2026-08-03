import { describe, expect, it } from 'vitest'
import { calculateDiscountAmount } from './discounts.js'

describe('calculateDiscountAmount', () => {
  it('calculates a percentage discount', () => {
    expect(calculateDiscountAmount({ discount_type: 'percentage', discount_value: 10, maximum_discount: null }, 14000)).toBe(1400)
  })

  it('applies the configured percentage cap', () => {
    expect(calculateDiscountAmount({ discount_type: 'percentage', discount_value: 20, maximum_discount: 1000 }, 14000)).toBe(1000)
  })

  it('never discounts more than the subtotal', () => {
    expect(calculateDiscountAmount({ discount_type: 'fixed', discount_value: 5000, maximum_discount: null }, 3000)).toBe(3000)
  })
})
