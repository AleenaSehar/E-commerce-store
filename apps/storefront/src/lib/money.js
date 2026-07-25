export function formatMoney(value, currency = 'PKR') {
  return new Intl.NumberFormat(currency === 'PKR' ? 'en-PK' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: currency === 'PKR' ? 'narrowSymbol' : 'symbol',
    maximumFractionDigits: currency === 'PKR' ? 0 : 2,
  }).format(Number(value))
}
