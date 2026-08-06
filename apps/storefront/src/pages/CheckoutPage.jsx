import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useCart } from '../context/cart-context.js'
import { apiRequest } from '../lib/api.js'
import { rememberOrder } from '../lib/recentOrders.js'
import { useAuth } from '../auth/auth-context.js'
import { formatMoney } from '../lib/money.js'

const initialForm = {
  email: '', recipientName: '', dialCode: '+92', phone: '', line1: '', line2: '',
  city: '', region: '', postalCode: '', notes: '',
}

const countries = [
  { code: 'PK', name: 'Pakistan', dialCode: '+92', flag: '🇵🇰' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦' },
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺' },
]

function FieldLabel({ children, optional = false }) {
  return (
    <span className="field-label">
      {children}
      {optional ? (
        <span className="optional-label">Optional</span>
      ) : (
        <span className="required-mark" aria-hidden="true">*</span>
      )}
    </span>
  )
}

export default function CheckoutPage() {
  const { clearCart, items, subtotal } = useCart()
  const { session, user } = useAuth()
  const [checkoutAttemptId] = useState(() => crypto.randomUUID())
  const [form, setForm] = useState(initialForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [order, setOrder] = useState(null)
  const [regions, setRegions] = useState([])
  const [cities, setCities] = useState([])
  const [locationMessage, setLocationMessage] = useState('')
  const [citiesLoading, setCitiesLoading] = useState(false)
  const [citySuggestionsOpen, setCitySuggestionsOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [discountCode, setDiscountCode] = useState('')
  const [discount, setDiscount] = useState(null)
  const [discountMessage, setDiscountMessage] = useState('')
  const [checkingDiscount, setCheckingDiscount] = useState(false)
  const [shipping, setShipping] = useState(null)
  const [shippingMessage, setShippingMessage] = useState('Select a region to calculate shipping.')
  const [tax, setTax] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setCitiesLoading(true)
      try {
        const data = await apiRequest('/api/locations/regions', {
          signal: controller.signal,
        })
        setRegions(data.regions)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setLocationMessage('Region suggestions are unavailable; you can still type your region.')
        }
      }
    }, 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const matchedRegion = regions.find(
      (region) => region.toLocaleLowerCase() === form.region.trim().toLocaleLowerCase(),
    )

    if (!matchedRegion) {
      return undefined
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiRequest(
          `/api/locations/cities?region=${encodeURIComponent(matchedRegion)}`,
          { signal: controller.signal },
        )
        setCities(data.cities)
        setLocationMessage(
          data.cities.length === 0
            ? 'City suggestions are unavailable; you can enter the city manually.'
            : '',
        )
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setCities([])
          setLocationMessage('City suggestions are unavailable; you can enter the city manually.')
        }
      } finally {
        setCitiesLoading(false)
      }
    }, 350)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [form.region, regions])

  useEffect(() => {
    const matchedRegion = regions.find((region) => region.toLocaleLowerCase() === form.region.trim().toLocaleLowerCase())
    if (!matchedRegion || items.length === 0) {
      return undefined
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setShippingMessage('Calculating shipping…')
      try {
        const data = await apiRequest('/api/checkout/shipping/preview', {
          method: 'POST', signal: controller.signal,
          body: JSON.stringify({ region: matchedRegion, items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })) }),
        })
        setShipping(data.shipping)
        setShippingMessage(data.shipping.amount === 0 ? 'Your order qualifies for free shipping.' : data.shipping.rule)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') { setShipping(null); setShippingMessage(requestError.message) }
      }
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [form.region, items, regions])

  useEffect(() => {
    const matchedRegion = regions.find((region) => region.toLocaleLowerCase() === form.region.trim().toLocaleLowerCase())
    if (!matchedRegion || !shipping) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiRequest('/api/checkout/tax/preview', {
          method: 'POST', signal: controller.signal,
          body: JSON.stringify({ region: matchedRegion, subtotal, discountAmount: discount?.amount || 0, shippingAmount: shipping.amount }),
        })
        setTax(data.tax)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setTax(null)
      }
    }, 150)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [discount?.amount, form.region, regions, shipping, subtotal])

  if (items.length === 0 && !order) {
    return <Navigate replace to="/cart" />
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'region' && { city: '' }),
    }))

    if (name === 'region') {
      setCities([])
      setShipping(null)
      setTax(null)
      setShippingMessage('Select a valid region to calculate shipping.')
      setLocationMessage('')
      setCitySuggestionsOpen(false)
    }
  }

  const normalizedCityQuery = form.city.trim().toLocaleLowerCase()
  const citySuggestions = cities
    .filter((city) => city.toLocaleLowerCase().includes(normalizedCityQuery))
    .sort((first, second) => {
      const firstStartsWith = first.toLocaleLowerCase().startsWith(normalizedCityQuery)
      const secondStartsWith = second.toLocaleLowerCase().startsWith(normalizedCityQuery)
      return Number(secondStartsWith) - Number(firstStartsWith) || first.localeCompare(second)
    })
    .slice(0, 8)

  function selectCity(city) {
    setForm((current) => ({ ...current, city }))
    setCitySuggestionsOpen(false)
  }

  async function placeOrder(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const checkoutEmail = user?.email || form.email
      const data = await apiRequest('/api/checkout/orders', {
        method: 'POST',
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
        body: JSON.stringify({
          checkoutAttemptId,
          email: checkoutEmail,
          items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
          shippingAddress: {
            recipientName: form.recipientName,
            phone: `${form.dialCode} ${form.phone.trim().replace(/^0+/, '')}`,
            line1: form.line1,
            line2: form.line2, city: form.city, region: form.region,
            postalCode: form.postalCode, countryCode: 'PK',
          },
          notes: form.notes,
          paymentMethod: 'cash_on_delivery',
          discountCode: discount?.code || '',
        }),
      })
      setOrder(data.order)
      rememberOrder({
        orderNumber: data.order.orderNumber,
        email: checkoutEmail.trim().toLowerCase(),
        placedAt: new Date().toISOString(),
      })
      clearCart()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function applyDiscount() {
    if (!discountCode.trim()) return
    setCheckingDiscount(true)
    setDiscountMessage('')
    try {
      const data = await apiRequest('/api/checkout/discounts/preview', {
        method: 'POST',
        body: JSON.stringify({
          code: discountCode.trim(),
          items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        }),
      })
      setDiscount(data.discount)
      setDiscountCode(data.discount.code)
      setDiscountMessage(`${data.discount.code} applied successfully.`)
    } catch (requestError) {
      setDiscount(null)
      setDiscountMessage(requestError.message)
    } finally {
      setCheckingDiscount(false)
    }
  }

  if (order) {
    return (
      <section className="page-width empty-state order-success">
        <p className="eyebrow">Order received</p>
        <h1>Thank you. We have reserved your selection.</h1>
        <p className="confirmed-order-number">
          Order <strong>{order.orderNumber}</strong>
          <button type="button" onClick={async () => {
            await navigator.clipboard.writeText(order.orderNumber)
            setCopied(true)
          }}>{copied ? 'Copied' : 'Copy number'}</button>
        </p>
        <p>{formatMoney(order.grandTotal, order.currency)}</p>
        <p>Shipping: <strong>{order.shippingTotal === 0 ? 'Free' : formatMoney(order.shippingTotal, order.currency)}</strong></p>
        <p>Tax: <strong>{order.taxTotal === 0 ? 'None' : formatMoney(order.taxTotal, order.currency)}</strong></p>
        <p>Payment method: <strong>Cash on delivery</strong>. The amount is due when your order arrives.</p>
        <div className="order-success-actions">
          <Link className="primary-link" state={{ orderNumber: order.orderNumber, email: user?.email || form.email }} to="/track-order">Track this order</Link>
          <Link className="secondary-link" to="/">Continue shopping</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page-width section checkout-page">
      <Link className="back-link" to="/cart">← Back to cart</Link>
      <div className="section-heading"><div><p className="eyebrow">Secure checkout</p><h2>Delivery &amp; payment</h2></div><p>Review where your order is going and how you will pay.</p></div>
      <form className="checkout-layout" onSubmit={(event) => void placeOrder(event)}>
        <div className="checkout-fields">
          <label><FieldLabel>Email</FieldLabel><input required readOnly={Boolean(user)} name="email" type="email" autoComplete="email" value={user?.email || form.email} onChange={updateField} />{user && <small>Connected to your signed-in account</small>}</label>
          <label><FieldLabel>Recipient name</FieldLabel><input required name="recipientName" autoComplete="name" value={form.recipientName} onChange={updateField} /></label>
          <label>
            <FieldLabel>Phone</FieldLabel>
            <span className="phone-input-group">
              <select aria-label="Phone country code" name="dialCode" value={form.dialCode} onChange={updateField}>
                {countries.map((country) => (
                  <option key={`${country.code}-${country.dialCode}`} value={country.dialCode}>
                    {country.flag} {country.dialCode}
                  </option>
                ))}
              </select>
              <input required name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="300 1234567" value={form.phone} onChange={updateField} />
            </span>
          </label>
          <label>
            <FieldLabel>Region / province</FieldLabel>
            <input required list="region-options" name="region" autoComplete="address-level1" placeholder="Start typing a region" value={form.region} onChange={updateField} />
            <datalist id="region-options">{regions.map((region) => <option key={region} value={region} />)}</datalist>
          </label>
          <label>
            <FieldLabel>City</FieldLabel>
            <span className="city-autocomplete">
              <input
                required
                aria-autocomplete="list"
                aria-controls="city-suggestions"
                aria-expanded={citySuggestionsOpen}
                name="city"
                autoComplete="off"
                placeholder={form.region ? 'Start typing a city' : 'Select a region first'}
                value={form.city}
                onChange={(event) => {
                  updateField(event)
                  setCitySuggestionsOpen(true)
                }}
                onFocus={() => setCitySuggestionsOpen(true)}
                onBlur={() => window.setTimeout(() => setCitySuggestionsOpen(false), 120)}
              />
              {citySuggestionsOpen && form.region && (
                <span className="autocomplete-menu" id="city-suggestions" role="listbox">
                  {citiesLoading && <span className="autocomplete-status">Loading cities…</span>}
                  {!citiesLoading && citySuggestions.map((city) => (
                    <button
                      key={city}
                      role="option"
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectCity(city)}
                    >
                      {city}
                    </button>
                  ))}
                  {!citiesLoading && citySuggestions.length === 0 && (
                    <span className="autocomplete-status">No match — keep typing to enter manually</span>
                  )}
                </span>
              )}
            </span>
          </label>
          {locationMessage && <p className="location-message wide-field">{locationMessage}</p>}
          <label className="wide-field"><FieldLabel>Address line 1</FieldLabel><input required name="line1" autoComplete="address-line1" value={form.line1} onChange={updateField} /></label>
          <label className="wide-field"><FieldLabel optional>Address line 2</FieldLabel><input name="line2" autoComplete="address-line2" value={form.line2} onChange={updateField} /></label>
          <label><FieldLabel optional>Postal code</FieldLabel><input name="postalCode" autoComplete="postal-code" value={form.postalCode} onChange={updateField} /></label>
          <div className="delivery-country"><span>Shipping country</span><strong>🇵🇰 Pakistan</strong></div>
          <label className="wide-field"><FieldLabel optional>Order notes</FieldLabel><textarea name="notes" rows="3" value={form.notes} onChange={updateField} /></label>
          <fieldset className="payment-methods wide-field">
            <legend><FieldLabel>Payment method</FieldLabel></legend>
            <label className="payment-option selected">
              <input checked readOnly name="paymentMethod" type="radio" value="cash_on_delivery" />
              <span><strong>Cash on delivery</strong><small>Pay in cash when your order reaches you.</small></span>
              <span aria-hidden="true">PKR</span>
            </label>
            <div className="payment-coming-soon">
              <span><strong>Online payment</strong><small>Card and wallet payments will be enabled after gateway verification.</small></span>
              <span>Coming soon</span>
            </div>
          </fieldset>
        </div>
        <aside className="order-summary checkout-summary">
          <p className="eyebrow">Review</p>
          {items.map((item) => <div key={item.variantId}><span>{item.productName} × {item.quantity}</span><strong>{formatMoney(item.price * item.quantity, item.currency)}</strong></div>)}
          <div className="discount-entry"><label htmlFor="discount-code">Discount code</label><span><input id="discount-code" value={discountCode} onChange={(event) => { setDiscountCode(event.target.value.toUpperCase()); setDiscount(null); setDiscountMessage('') }} /><button disabled={checkingDiscount || !discountCode.trim()} type="button" onClick={() => void applyDiscount()}>{checkingDiscount ? 'Checking…' : 'Apply'}</button></span>{discountMessage && <small className={discount ? 'success' : 'error'}>{discountMessage}</small>}</div>
          {discount && <div className="summary-discount"><span>Discount ({discount.code})</span><strong>−{formatMoney(discount.amount, items[0]?.currency)}</strong></div>}
          <div className="summary-shipping"><span>Shipping</span><strong>{shipping ? shipping.amount === 0 ? 'Free' : formatMoney(shipping.amount, items[0]?.currency) : '—'}</strong></div>
          <small className="shipping-message">{shippingMessage}</small>
          <div className="summary-tax"><span>Tax{tax?.ratePercent > 0 ? ` (${tax.ratePercent}%)` : ''}</span><strong>{tax?.amount > 0 ? formatMoney(tax.amount, items[0]?.currency) : 'None'}</strong></div>
          <div className="summary-total"><span>Estimated total</span><strong>{formatMoney((discount ? discount.grandTotal : subtotal) + (shipping?.amount || 0) + (tax?.amount || 0), items[0]?.currency)}</strong></div>
          <div className="summary-payment"><span>Payment</span><strong>Cash on delivery</strong></div>
          {error && <p className="checkout-error">{error}</p>}
          <button className="primary-link" disabled={submitting} type="submit">{submitting ? 'Placing order…' : 'Place order'}</button>
        </aside>
      </form>
    </section>
  )
}
