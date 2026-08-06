import { describe, expect, it } from 'vitest'
import { calculateTaxAmount } from './tax.js'

describe('calculateTaxAmount', () => {
  it('taxes merchandise after discounts', () => expect(calculateTaxAmount({ rate_percent: 10, includes_shipping: false }, 5000, 500, 250)).toEqual({ taxableAmount: 4500, amount: 450 }))
  it('optionally includes shipping', () => expect(calculateTaxAmount({ rate_percent: 5, includes_shipping: true }, 5000, 0, 250)).toEqual({ taxableAmount: 5250, amount: 262.5 }))
  it('supports the safe zero-percent default', () => expect(calculateTaxAmount({ rate_percent: 0, includes_shipping: false }, 5000)).toEqual({ taxableAmount: 5000, amount: 0 }))
})
