import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const emptyCategory = { description: '', name: '', slug: '', sortOrder: '0' }

function toSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function CategoryCard({ canEdit, category, onReload, session }) {
  const [form, setForm] = useState({
    description: category.description || '',
    isActive: category.is_active,
    name: category.name,
    slug: category.slug,
    sortOrder: String(category.sort_order),
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changed = form.description !== (category.description || '')
    || form.isActive !== category.is_active
    || form.name !== category.name
    || form.slug !== category.slug
    || Number(form.sortOrder) !== category.sort_order

  function update(event) {
    const { checked, name, type, value } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await apiRequest(`/api/admin/categories/${category.id}`, session.access_token, {
        method: 'PATCH',
        body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder) }),
      })
      await onReload()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="category-card" onSubmit={(event) => void save(event)}>
      <div className="category-card-heading">
        <div><span className={`stock-status ${category.is_active ? 'healthy' : 'low'}`}>{category.is_active ? 'Active' : 'Archived'}</span><h2>{category.name}</h2></div>
        <span>{category.productCount} product{category.productCount === 1 ? '' : 's'}</span>
      </div>
      <div className="category-form-grid">
        <label><span className="field-name">Name <b>*</b></span><input required disabled={!canEdit} maxLength="80" name="name" value={form.name} onChange={update} /></label>
        <label><span className="field-name">URL slug <b>*</b></span><input required disabled={!canEdit} maxLength="80" name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={update} /></label>
        <label>Display order<input required disabled={!canEdit} min="0" max="10000" name="sortOrder" type="number" value={form.sortOrder} onChange={update} /></label>
        <label className="checkbox-label"><input checked={form.isActive} disabled={!canEdit || category.activeProductCount > 0} name="isActive" type="checkbox" onChange={update} /> Visible on storefront</label>
        <label className="wide-field">Description<textarea disabled={!canEdit} maxLength="1000" name="description" rows="3" value={form.description} onChange={update} /></label>
      </div>
      {category.activeProductCount > 0 && <p className="category-guidance">Move or archive {category.activeProductCount} active product{category.activeProductCount === 1 ? '' : 's'} before archiving this category.</p>}
      {error && <p className="inline-error">{error}</p>}
      {canEdit && <button className="primary-button" disabled={!changed || saving} type="submit">{saving ? 'Saving…' : 'Save category'}</button>}
    </form>
  )
}

export default function CategoriesPage() {
  const { profile, session } = useAuth()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(emptyCategory)
  const [creating, setCreating] = useState(false)
  const [slugEdited, setSlugEdited] = useState(false)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const canEdit = profile?.role === 'manager' || profile?.role === 'admin'

  const loadCategories = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const data = await apiRequest('/api/admin/categories/manage', session.access_token)
      setCategories(data.categories)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadCategories(), 0)
    return () => window.clearTimeout(timer)
  }, [loadCategories])

  function updateCreateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'name' && !slugEdited ? { slug: toSlug(value) } : {}),
    }))
  }

  async function createCategory(event) {
    event.preventDefault()
    setCreating(true)
    setError('')
    try {
      await apiRequest('/api/admin/categories', session.access_token, {
        method: 'POST',
        body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder) }),
      })
      setForm(emptyCategory)
      setSlugEdited(false)
      await loadCategories()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <header className="admin-header"><div><p className="eyebrow">Catalog structure</p><h1>Categories</h1><p className="page-intro">Manage storefront navigation, descriptions, and display order.</p></div><span className="environment-badge">{categories.length} categories</span></header>
      {!canEdit && <p className="notice">Your role has read-only category access.</p>}
      {canEdit && <form className="category-create-panel" onSubmit={(event) => void createCategory(event)}>
        <div><p className="eyebrow">New navigation group</p><h2>Create category</h2></div>
        <div className="category-form-grid">
          <label><span className="field-name">Name <b>*</b></span><input required maxLength="80" name="name" value={form.name} onChange={updateCreateForm} /></label>
          <label><span className="field-name">URL slug <b>*</b></span><input required maxLength="80" name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => { setSlugEdited(true); updateCreateForm(event) }} /></label>
          <label>Display order<input required min="0" max="10000" name="sortOrder" type="number" value={form.sortOrder} onChange={updateCreateForm} /></label>
          <label className="wide-field">Description<textarea maxLength="1000" name="description" rows="3" value={form.description} onChange={updateCreateForm} /></label>
        </div>
        {error && <p className="inline-error">{error}</p>}
        <button className="primary-button" disabled={creating} type="submit">{creating ? 'Creating…' : 'Create category'}</button>
      </form>}
      {status === 'loading' && <p className="loading-state">Loading categories…</p>}
      {status === 'error' && <div className="error-state"><p>{error}</p><button type="button" onClick={() => void loadCategories()}>Try again</button></div>}
      {status === 'ready' && <section className="category-list" aria-label="Categories">{categories.map((category) => <CategoryCard key={`${category.id}-${category.updated_at || ''}-${category.is_active}`} canEdit={canEdit} category={category} onReload={loadCategories} session={session} />)}</section>}
    </>
  )
}
