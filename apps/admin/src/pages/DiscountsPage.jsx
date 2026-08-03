import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const defaults = {
  code: '', description: '', discountType: 'percentage', discountValue: '10',
  minimumSubtotal: '0', maximumDiscount: '', usageLimit: '', startsAt: '', endsAt: '',
  isActive: true,
}

function payload(form) {
  return {
    ...form,
    code: form.code.toUpperCase(),
    discountValue: Number(form.discountValue),
    minimumSubtotal: Number(form.minimumSubtotal),
    maximumDiscount: form.maximumDiscount === '' ? null : Number(form.maximumDiscount),
    usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
    startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
    endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
  }
}

function DiscountFields({ form, onChange }) {
  return <div className="discount-form-grid">
    <label><span>Code *</span><input required maxLength="32" name="code" pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,31}" value={form.code} onChange={onChange} /></label>
    <label><span>Type *</span><select name="discountType" value={form.discountType} onChange={onChange}><option value="percentage">Percentage</option><option value="fixed">Fixed PKR</option></select></label>
    <label><span>Value *</span><input required min="1" max={form.discountType === 'percentage' ? '100' : '100000000'} name="discountValue" type="number" value={form.discountValue} onChange={onChange} /></label>
    <label><span>Minimum subtotal</span><input required min="0" name="minimumSubtotal" type="number" value={form.minimumSubtotal} onChange={onChange} /></label>
    <label><span>Maximum discount</span><input min="1" name="maximumDiscount" placeholder="No cap" type="number" value={form.maximumDiscount} onChange={onChange} /></label>
    <label><span>Usage limit</span><input min="1" name="usageLimit" placeholder="Unlimited" type="number" value={form.usageLimit} onChange={onChange} /></label>
    <label><span>Starts at</span><input name="startsAt" type="datetime-local" value={form.startsAt} onChange={onChange} /></label>
    <label><span>Ends at</span><input name="endsAt" type="datetime-local" value={form.endsAt} onChange={onChange} /></label>
    <label className="wide-field"><span>Description</span><textarea maxLength="500" name="description" rows="2" value={form.description} onChange={onChange} /></label>
    <label className="checkbox-label wide-field"><input checked={form.isActive} name="isActive" type="checkbox" onChange={onChange} /> Active and available at checkout</label>
  </div>
}

function editForm(discount) {
  const localDate = (value) => value ? new Date(value).toISOString().slice(0, 16) : ''
  return {
    code: discount.code, description: discount.description,
    discountType: discount.discount_type, discountValue: String(discount.discount_value),
    minimumSubtotal: String(discount.minimum_subtotal),
    maximumDiscount: discount.maximum_discount === null ? '' : String(discount.maximum_discount),
    usageLimit: discount.usage_limit === null ? '' : String(discount.usage_limit),
    startsAt: localDate(discount.starts_at), endsAt: localDate(discount.ends_at),
    isActive: discount.is_active,
  }
}

function DiscountCard({ canEdit, discount, onReload, session }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(() => editForm(discount))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  function update(event) {
    const { checked, name, type, value } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }
  async function save(event) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      await apiRequest(`/api/admin/discounts/${discount.id}`, session.access_token, { method: 'PATCH', body: JSON.stringify(payload(form)) })
      setEditing(false); await onReload()
    } catch (requestError) { setError(requestError.message) } finally { setSaving(false) }
  }
  return <article className="discount-card">
    <div className="discount-heading"><div><span className={`stock-status ${discount.is_active ? 'healthy' : 'low'}`}>{discount.is_active ? 'Active' : 'Inactive'}</span><h2>{discount.code}</h2><p>{discount.description || 'No description'}</p></div><div><strong>{discount.discount_type === 'percentage' ? `${Number(discount.discount_value)}%` : `PKR ${Number(discount.discount_value).toLocaleString('en-PK')}`}</strong><span>{discount.usage_count}{discount.usage_limit === null ? '' : ` / ${discount.usage_limit}`} uses</span></div></div>
    {editing ? <form onSubmit={(event) => void save(event)}><DiscountFields form={form} onChange={update} />{error && <p className="inline-error">{error}</p>}<div className="form-actions"><button className="secondary-button" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save discount'}</button></div></form> : canEdit && <button className="secondary-button" type="button" onClick={() => setEditing(true)}>Edit discount</button>}
  </article>
}

export default function DiscountsPage() {
  const { profile, session } = useAuth()
  const [discounts, setDiscounts] = useState([])
  const [form, setForm] = useState(defaults)
  const [creating, setCreating] = useState(false)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const canEdit = profile?.role === 'manager' || profile?.role === 'admin'
  const load = useCallback(async () => {
    setStatus('loading'); setError('')
    try { const data = await apiRequest('/api/admin/discounts', session.access_token); setDiscounts(data.discounts); setStatus('ready') }
    catch (requestError) { setError(requestError.message); setStatus('error') }
  }, [session.access_token])
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer) }, [load])
  function update(event) { const { checked, name, type, value } = event.target; setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value })) }
  async function create(event) {
    event.preventDefault(); setCreating(true); setError('')
    try { await apiRequest('/api/admin/discounts', session.access_token, { method: 'POST', body: JSON.stringify(payload(form)) }); setForm(defaults); await load() }
    catch (requestError) { setError(requestError.message) } finally { setCreating(false) }
  }
  return <><header className="admin-header"><div><p className="eyebrow">Promotions</p><h1>Discounts</h1><p className="page-intro">Create controlled checkout offers with dates, minimums, caps, and usage limits.</p></div><span className="environment-badge">{discounts.length} codes</span></header>
    {!canEdit && <p className="notice">Your role has read-only discount access.</p>}
    {canEdit && <form className="discount-create-panel" onSubmit={(event) => void create(event)}><div><p className="eyebrow">New promotion</p><h2>Create discount code</h2></div><DiscountFields form={form} onChange={update} />{error && <p className="inline-error">{error}</p>}<button className="primary-button" disabled={creating} type="submit">{creating ? 'Creating…' : 'Create discount'}</button></form>}
    {status === 'loading' && <p className="loading-state">Loading discounts…</p>}{status === 'error' && <div className="error-state"><p>{error}</p><button type="button" onClick={() => void load()}>Try again</button></div>}
    {status === 'ready' && <section className="discount-list">{discounts.length ? discounts.map((discount) => <DiscountCard key={`${discount.id}-${discount.updated_at}`} canEdit={canEdit} discount={discount} onReload={load} session={session} />) : <p className="notice">No discount codes yet.</p>}</section>}</>
}
