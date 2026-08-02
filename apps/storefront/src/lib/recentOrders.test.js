// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest'
import { getRecentOrders, rememberOrder } from './recentOrders.js'

describe('recent orders', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('returns an empty list when stored data is invalid', () => {
    window.localStorage.setItem('soleil-and-sage-recent-orders-v1', 'not-json')

    expect(getRecentOrders()).toEqual([])
  })

  it('keeps the newest five unique order references', () => {
    for (let index = 1; index <= 6; index += 1) {
      rememberOrder({ orderNumber: `SS-${index}`, email: 'shopper@example.com' })
    }

    expect(getRecentOrders().map((order) => order.orderNumber)).toEqual([
      'SS-6',
      'SS-5',
      'SS-4',
      'SS-3',
      'SS-2',
    ])

    rememberOrder({ orderNumber: 'SS-4', email: 'updated@example.com' })
    expect(getRecentOrders()[0]).toEqual({
      orderNumber: 'SS-4',
      email: 'updated@example.com',
    })
  })
})
