import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const regions = ['Azad Kashmir', 'Balochistan', 'Gilgit-Baltistan', 'Islamabad Capital Territory', 'Khyber Pakhtunkhwa', 'Punjab', 'Sindh']
const defaults = { name: '', region: '', shippingFee: '250', freeShippingThreshold: '5000', isActive: true }

function values(rule) {
  return { name: rule.name, region: rule.region || '', shippingFee: String(rule.shipping_fee), freeShippingThreshold: rule.free_shipping_threshold === null ? '' : String(rule.free_shipping_threshold), isActive: rule.is_active }
}
function payload(form) {
  return { ...form, region: form.region || null, shippingFee: Number(form.shippingFee), freeShippingThreshold: form.freeShippingThreshold === '' ? null : Number(form.freeShippingThreshold) }
}
function Fields({ form, onChange }) {
  return <div className="shipping-form-grid">
    <label><span>Name *</span><input required maxLength="120" name="name" value={form.name} onChange={onChange} /></label>
    <label><span>Region</span><select name="region" value={form.region} onChange={onChange}><option value="">Nationwide fallback</option>{regions.map((region) => <option key={region}>{region}</option>)}</select></label>
    <label><span>Shipping fee (PKR) *</span><input required min="0" name="shippingFee" type="number" value={form.shippingFee} onChange={onChange} /></label>
    <label><span>Free shipping from (PKR)</span><input min="1" name="freeShippingThreshold" placeholder="Never" type="number" value={form.freeShippingThreshold} onChange={onChange} /></label>
    <label className="checkbox-label wide-field"><input checked={form.isActive} name="isActive" type="checkbox" onChange={onChange} /> Active at checkout</label>
  </div>
}
function RuleCard({ canEdit, onReload, rule, session }) {
  const [form, setForm] = useState(() => values(rule)); const [editing, setEditing] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  function update(event) { const { checked, name, type, value } = event.target; setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value })) }
  async function save(event) { event.preventDefault(); setSaving(true); setError(''); try { await apiRequest(`/api/admin/shipping-rules/${rule.id}`, session.access_token, { method: 'PATCH', body: JSON.stringify(payload(form)) }); setEditing(false); await onReload() } catch (requestError) { setError(requestError.message) } finally { setSaving(false) } }
  return <article className="shipping-rule-card"><div className="shipping-rule-heading"><div><span className={`stock-status ${rule.is_active ? 'healthy' : 'low'}`}>{rule.is_active ? 'Active' : 'Inactive'}</span><h2>{rule.name}</h2><p>{rule.region || 'Nationwide fallback'}</p></div><div><strong>PKR {Number(rule.shipping_fee).toLocaleString('en-PK')}</strong><span>{rule.free_shipping_threshold === null ? 'No free shipping' : `Free from PKR ${Number(rule.free_shipping_threshold).toLocaleString('en-PK')}`}</span></div></div>{editing ? <form onSubmit={(event) => void save(event)}><Fields form={form} onChange={update} />{error && <p className="inline-error">{error}</p>}<div className="form-actions"><button className="secondary-button" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save rule'}</button></div></form> : canEdit && <button className="secondary-button" type="button" onClick={() => setEditing(true)}>Edit rule</button>}</article>
}
export default function ShippingRulesPage() {
  const { profile, session } = useAuth(); const [rules, setRules] = useState([]); const [form, setForm] = useState(defaults); const [status, setStatus] = useState('loading'); const [creating, setCreating] = useState(false); const [error, setError] = useState(''); const canEdit = profile?.role === 'manager' || profile?.role === 'admin'
  const load = useCallback(async () => { setStatus('loading'); setError(''); try { const data = await apiRequest('/api/admin/shipping-rules', session.access_token); setRules(data.rules); setStatus('ready') } catch (requestError) { setError(requestError.message); setStatus('error') } }, [session.access_token])
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer) }, [load])
  function update(event) { const { checked, name, type, value } = event.target; setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value })) }
  async function create(event) { event.preventDefault(); setCreating(true); setError(''); try { await apiRequest('/api/admin/shipping-rules', session.access_token, { method: 'POST', body: JSON.stringify(payload(form)) }); setForm(defaults); await load() } catch (requestError) { setError(requestError.message) } finally { setCreating(false) } }
  return <><header className="admin-header"><div><p className="eyebrow">Delivery pricing</p><h1>Shipping rules</h1><p className="page-intro">Set a nationwide fallback and optional regional overrides.</p></div><span className="environment-badge">{rules.length} rules</span></header>{!canEdit && <p className="notice">Your role has read-only shipping access.</p>}{canEdit && <form className="shipping-create-panel" onSubmit={(event) => void create(event)}><div><p className="eyebrow">New delivery rule</p><h2>Create shipping rule</h2></div><Fields form={form} onChange={update} />{error && <p className="inline-error">{error}</p>}<button className="primary-button" disabled={creating} type="submit">{creating ? 'Creating…' : 'Create rule'}</button></form>}{status === 'loading' && <p className="loading-state">Loading shipping rules…</p>}{status === 'error' && <div className="error-state"><p>{error}</p><button type="button" onClick={() => void load()}>Try again</button></div>}{status === 'ready' && <section className="shipping-rule-list">{rules.map((rule) => <RuleCard key={`${rule.id}-${rule.updated_at}`} canEdit={canEdit} onReload={load} rule={rule} session={session} />)}</section>}</>
}
