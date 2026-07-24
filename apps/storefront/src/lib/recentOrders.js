const storageKey = 'soleil-and-sage-recent-orders-v1'

export function getRecentOrders() {
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    return Array.isArray(value) ? value.slice(0, 5) : []
  } catch {
    return []
  }
}

export function rememberOrder(order) {
  const current = getRecentOrders().filter(
    (item) => item.orderNumber !== order.orderNumber,
  )
  window.localStorage.setItem(storageKey, JSON.stringify([order, ...current].slice(0, 5)))
}
