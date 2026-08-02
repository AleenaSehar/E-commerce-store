import { describe, expect, it } from 'vitest'
import { formatMoney } from './money.js'

describe('formatMoney', () => {
  it('formats PKR without decimal places', () => {
    expect(formatMoney(14000).replace(/\s/u, ' ')).toBe('Rs 14,000')
  })

  it('keeps two decimal places for non-PKR currencies', () => {
    expect(formatMoney(19.5, 'USD')).toBe('$19.50')
  })
})
