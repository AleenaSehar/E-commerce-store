export function calculateTaxAmount(rule, subtotal, discountAmount = 0, shippingAmount = 0) {
  const taxableAmount = Math.max(0, subtotal - discountAmount)
    + (rule.includes_shipping ? shippingAmount : 0)
  return {
    taxableAmount,
    amount: Math.round(taxableAmount * Number(rule.rate_percent)) / 100,
  }
}
