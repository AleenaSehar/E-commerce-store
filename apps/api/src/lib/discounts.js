export function calculateDiscountAmount(discount, subtotal) {
  const value = Number(discount.discount_value)
  let amount = discount.discount_type === 'percentage' ? subtotal * value / 100 : value

  if (discount.maximum_discount !== null) {
    amount = Math.min(amount, Number(discount.maximum_discount))
  }

  return Math.min(amount, subtotal)
}
