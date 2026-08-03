export function calculateShippingAmount(rule, subtotal) {
  if (rule.free_shipping_threshold !== null && subtotal >= Number(rule.free_shipping_threshold)) {
    return 0
  }
  return Number(rule.shipping_fee)
}
