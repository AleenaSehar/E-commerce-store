import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { apiRequest } from '../lib/api.js'

const initialProduct = {
  categoryId: '',
  description: '',
  icon: '✦',
  initialStock: '0',
  isFeatured: false,
  lowStockThreshold: '5',
  name: '',
  price: '',
  sku: '',
  slug: '',
  status: 'draft',
  variantName: 'Standard',
}

function toSlug(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toSku(value) {
  const base = value
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56)

  return base ? `${base}-STD` : ''
}

function ProductCreateForm({ categories, onCancel, onCreated, session }) {
  const [form, setForm] = useState(initialProduct)
  const [imageFile, setImageFile] = useState(null)
  const [slugEdited, setSlugEdited] = useState(false)
  const [skuEdited, setSkuEdited] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateField(event) {
    const { checked, name, type, value } = event.target
    const nextValue = type === 'checkbox' ? checked : value
    setForm((current) => ({
      ...current,
      [name]: nextValue,
      ...(name === 'name' && !slugEdited ? { slug: toSlug(value) } : {}),
      ...(name === 'name' && !skuEdited ? { sku: toSku(value) } : {}),
    }))
  }

  async function createProduct(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      const { product } = await apiRequest('/api/admin/products', session.access_token, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          initialStock: Number(form.initialStock),
          lowStockThreshold: Number(form.lowStockThreshold),
          price: Number(form.price),
          sku: form.sku.toUpperCase(),
        }),
      })
      let imageWarning = ''
      if (imageFile) {
        const imageBody = new FormData()
        imageBody.append('image', imageFile)
        try {
          await apiRequest(
            `/api/admin/products/${product.id}/image`,
            session.access_token,
            { method: 'POST', body: imageBody },
          )
        } catch (uploadError) {
          imageWarning = `Product created, but the image upload failed: ${uploadError.message}`
        }
      }
      onCreated(product, imageWarning)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="product-create-panel">
      <div className="form-heading">
        <div><p className="eyebrow">New catalog item</p><h2>Create product</h2></div>
        <button className="text-button" disabled={saving} type="button" onClick={onCancel}>Close</button>
      </div>
      <form onSubmit={(event) => void createProduct(event)}>
        <fieldset>
          <legend>Product details</legend>
          <div className="product-form-grid">
            <label><span className="field-name">Product name <b>*</b></span><input required maxLength="160" name="name" value={form.name} onChange={updateField} /></label>
            <label><span className="field-name">URL slug <b>*</b></span><input required maxLength="160" name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => {
              setSlugEdited(true)
              updateField(event)
            }} /></label>
            <label><span className="field-name">Category <b>*</b></span><select required name="categoryId" value={form.categoryId} onChange={updateField}><option value="">Select a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label><span className="field-name">Status <b>*</b></span><select name="status" value={form.status} onChange={updateField}><option value="draft">Draft</option><option value="active">Active</option></select></label>
            <label className="wide-field">Description<textarea maxLength="5000" name="description" rows="3" value={form.description} onChange={updateField} /></label>
            <label className="checkbox-label wide-field"><input checked={form.isFeatured} name="isFeatured" type="checkbox" onChange={updateField} /> Feature this product on the storefront</label>
            <label className="wide-field">
              Product image
              <input accept="image/jpeg,image/png,image/webp" type="file" onChange={(event) => setImageFile(event.target.files?.[0] || null)} />
              <small>Optional JPEG, PNG, or WebP. Maximum size 5 MB.</small>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Initial variant &amp; inventory</legend>
          <div className="product-form-grid">
            <label><span className="field-name">Variant name <b>*</b></span><input required maxLength="120" name="variantName" value={form.variantName} onChange={updateField} /></label>
            <label>
              <span className="field-name">SKU <b>*</b></span>
              <input required maxLength="64" name="sku" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={form.sku} onChange={(event) => {
                setSkuEdited(true)
                updateField(event)
              }} />
              <small>Unique inventory code for this variant, for example SNEAKERS-STD.</small>
            </label>
            <label><span className="field-name">Price (PKR) <b>*</b></span><input required min="1" name="price" step="1" type="number" value={form.price} onChange={updateField} /></label>
            <label>
              <span className="field-name">Storefront placeholder <b>*</b></span>
              <select name="icon" value={form.icon} onChange={updateField}>
                <option value="✦">✦ General product</option>
                <option value="👟">👟 Shoes</option>
                <option value="👕">👕 Clothing</option>
                <option value="🧥">🧥 Outerwear</option>
                <option value="🧴">🧴 Beauty</option>
                <option value="💄">💄 Makeup</option>
              </select>
              <small>Temporary visual until product image uploads are added.</small>
            </label>
            <label><span className="field-name">Initial stock <b>*</b></span><input required min="0" max="100000" name="initialStock" type="number" value={form.initialStock} onChange={updateField} /></label>
            <label><span className="field-name">Low-stock threshold <b>*</b></span><input required min="0" max="100000" name="lowStockThreshold" type="number" value={form.lowStockThreshold} onChange={updateField} /></label>
          </div>
        </fieldset>

        {error && <p className="inline-error">{error}</p>}
        <div className="form-actions">
          <button className="secondary-button" disabled={saving} type="button" onClick={onCancel}>Cancel</button>
          <button className="primary-button" disabled={saving} type="submit">{saving ? 'Creating…' : 'Create product'}</button>
        </div>
      </form>
    </section>
  )
}

function editValues(product, variant) {
  return {
    categoryId: product.category?.id || '',
    compareAtPrice: variant?.compare_at_price ?? '',
    description: product.description,
    icon: variant?.attributes?.icon || '✦',
    isActive: variant?.is_active ?? true,
    isFeatured: product.is_featured,
    lowStockThreshold: String(variant?.inventory?.low_stock_threshold ?? 5),
    name: product.name,
    price: String(variant?.price ?? ''),
    sku: variant?.sku || '',
    slug: product.slug,
    status: product.status,
    variantName: variant?.name || '',
  }
}

function ProductEditForm({ categories, onCancel, onReload, onSaved, product, session }) {
  const [variantId, setVariantId] = useState(product.variants[0]?.id || '')
  const [form, setForm] = useState(() => editValues(product, product.variants[0]))
  const [addingVariant, setAddingVariant] = useState(false)
  const [variantForm, setVariantForm] = useState({
    compareAtPrice: '', icon: '✦', initialStock: '0', lowStockThreshold: '5',
    price: '', sku: '', variantName: '',
  })
  const [saving, setSaving] = useState(false)
  const [imageUrl, setImageUrl] = useState(product.imageUrl)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState('')

  function update(setter) {
    return (event) => {
      const { checked, name, type, value } = event.target
      setter((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    }
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { product: saved } = await apiRequest(
        `/api/admin/products/${product.id}/details`, session.access_token,
        { method: 'PATCH', body: JSON.stringify({
          ...form,
          compareAtPrice: form.compareAtPrice === '' ? null : Number(form.compareAtPrice),
          lowStockThreshold: Number(form.lowStockThreshold),
          price: Number(form.price),
          sku: form.sku.toUpperCase(),
          variantId,
        }) },
      )
      onSaved(saved)
      onCancel()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function addVariant(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await apiRequest(`/api/admin/products/${product.id}/variants`, session.access_token, {
        method: 'POST', body: JSON.stringify({
          ...variantForm,
          compareAtPrice: variantForm.compareAtPrice === '' ? null : Number(variantForm.compareAtPrice),
          initialStock: Number(variantForm.initialStock),
          lowStockThreshold: Number(variantForm.lowStockThreshold),
          price: Number(variantForm.price),
          sku: variantForm.sku.toUpperCase(),
        }),
      })
      await onReload()
      onCancel()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function replaceImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadingImage(true)
    setError('')
    const body = new FormData()
    body.append('image', file)
    try {
      const { image } = await apiRequest(
        `/api/admin/products/${product.id}/image`, session.access_token,
        { method: 'POST', body },
      )
      setImageUrl(image.url)
      await onReload()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUploadingImage(false)
    }
  }

  async function removeCurrentImage() {
    if (!window.confirm('Remove this product image and use its placeholder instead?')) return
    setUploadingImage(true)
    setError('')
    try {
      await apiRequest(`/api/admin/products/${product.id}/image`, session.access_token, {
        method: 'DELETE',
      })
      setImageUrl(null)
      await onReload()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUploadingImage(false)
    }
  }

  const iconSelect = (value, onChange) => (
    <select name="icon" value={value} onChange={onChange}>
      <option value="✦">✦ General</option><option value="👟">👟 Shoes</option>
      <option value="👕">👕 Clothing</option><option value="🧥">🧥 Outerwear</option>
      <option value="🧴">🧴 Beauty</option><option value="💄">💄 Makeup</option>
    </select>
  )

  return (
    <section className="product-create-panel product-edit-panel">
      <div className="form-heading">
        <div><p className="eyebrow">Catalog editor</p><h2>Edit {product.name}</h2></div>
        <button className="text-button" disabled={saving} type="button" onClick={onCancel}>Close</button>
      </div>
      <form onSubmit={(event) => void save(event)}>
        <fieldset><legend>Product details</legend><div className="product-form-grid">
          <label><span className="field-name">Product name <b>*</b></span><input required name="name" maxLength="160" value={form.name || ''} onChange={update(setForm)} /></label>
          <label><span className="field-name">URL slug <b>*</b></span><input required name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug || ''} onChange={update(setForm)} /></label>
          <label><span className="field-name">Category <b>*</b></span><select required name="categoryId" value={form.categoryId || ''} onChange={update(setForm)}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label><span className="field-name">Status <b>*</b></span><select name="status" value={form.status || 'draft'} onChange={update(setForm)}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select></label>
          <label className="wide-field">Description<textarea name="description" rows="3" value={form.description || ''} onChange={update(setForm)} /></label>
          <label className="checkbox-label wide-field"><input name="isFeatured" type="checkbox" checked={Boolean(form.isFeatured)} onChange={update(setForm)} /> Featured on storefront</label>
          <div className="wide-field edit-image-field">
            <span className="field-name">Product image</span>
            <div className="edit-image-preview">
              {imageUrl ? <img src={imageUrl} alt={product.imageAlt || product.name} /> : <span aria-label="No uploaded product image" role="img">{form.icon || '✦'}</span>}
            </div>
            <div className="edit-image-actions">
              <label className="secondary-button image-file-button">
                {uploadingImage ? 'Uploading…' : imageUrl ? 'Replace image' : 'Upload image'}
                <input accept="image/jpeg,image/png,image/webp" disabled={uploadingImage} type="file" onChange={(event) => void replaceImage(event)} />
              </label>
              {imageUrl && <button className="danger-outline-button" disabled={uploadingImage} type="button" onClick={() => void removeCurrentImage()}>Remove image</button>}
            </div>
            <small>JPEG, PNG, or WebP up to 5 MB. Changes apply immediately.</small>
          </div>
        </div></fieldset>
        <fieldset><legend>Edit a variant</legend><div className="product-form-grid">
          <label className="wide-field">Variant to edit<select value={variantId} onChange={(event) => {
            const nextId = event.target.value
            setVariantId(nextId)
            setForm(editValues(product, product.variants.find((variant) => variant.id === nextId)))
          }}>{product.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name} · {variant.sku}</option>)}</select></label>
          <label><span className="field-name">Variant name <b>*</b></span><input required name="variantName" value={form.variantName || ''} onChange={update(setForm)} /></label>
          <label><span className="field-name">SKU <b>*</b></span><input required name="sku" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={form.sku || ''} onChange={update(setForm)} /></label>
          <label><span className="field-name">Price (PKR) <b>*</b></span><input required min="1" name="price" step="1" type="number" value={form.price || ''} onChange={update(setForm)} /></label>
          <label>Compare-at price<input min="1" name="compareAtPrice" step="1" type="number" value={form.compareAtPrice ?? ''} onChange={update(setForm)} /></label>
          <label><span className="field-name">Low-stock threshold <b>*</b></span><input required min="0" name="lowStockThreshold" type="number" value={form.lowStockThreshold || '0'} onChange={update(setForm)} /></label>
          <label>Storefront placeholder{iconSelect(form.icon || '✦', update(setForm))}</label>
          <label className="checkbox-label wide-field"><input name="isActive" type="checkbox" checked={Boolean(form.isActive)} onChange={update(setForm)} /> Variant is available for sale</label>
        </div></fieldset>
        {error && <p className="inline-error">{error}</p>}
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={() => setAddingVariant((value) => !value)}>{addingVariant ? 'Cancel new variant' : 'Add another variant'}</button>
          <button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
      {addingVariant && <form className="variant-create-form" onSubmit={(event) => void addVariant(event)}><fieldset><legend>New variant</legend><div className="product-form-grid">
        <label><span className="field-name">Variant name <b>*</b></span><input required name="variantName" value={variantForm.variantName} onChange={update(setVariantForm)} /></label>
        <label><span className="field-name">SKU <b>*</b></span><input required name="sku" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" value={variantForm.sku} onChange={update(setVariantForm)} /></label>
        <label><span className="field-name">Price (PKR) <b>*</b></span><input required min="1" name="price" type="number" value={variantForm.price} onChange={update(setVariantForm)} /></label>
        <label>Compare-at price<input min="1" name="compareAtPrice" type="number" value={variantForm.compareAtPrice} onChange={update(setVariantForm)} /></label>
        <label><span className="field-name">Opening stock <b>*</b></span><input required min="0" name="initialStock" type="number" value={variantForm.initialStock} onChange={update(setVariantForm)} /></label>
        <label><span className="field-name">Low-stock threshold <b>*</b></span><input required min="0" name="lowStockThreshold" type="number" value={variantForm.lowStockThreshold} onChange={update(setVariantForm)} /></label>
        <label>Storefront placeholder{iconSelect(variantForm.icon, update(setVariantForm))}</label>
      </div></fieldset><div className="form-actions"><button className="primary-button" disabled={saving} type="submit">{saving ? 'Adding…' : 'Add variant'}</button></div></form>}
    </section>
  )
}

function ProductRow({ product, canEdit, onEdit, onSaved }) {
  const { session } = useAuth()
  const [status, setStatus] = useState(product.status)
  const [isFeatured, setIsFeatured] = useState(product.is_featured)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [imageMessage, setImageMessage] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const hasChanges = status !== product.status || isFeatured !== product.is_featured

  async function saveProduct() {
    setSaving(true)
    setError('')

    try {
      const { product: savedProduct } = await apiRequest(
        `/api/admin/products/${product.id}`,
        session.access_token,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, isFeatured }),
        },
      )
      onSaved(savedProduct)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function uploadImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadingImage(true)
    setError('')
    setImageMessage('')
    const body = new FormData()
    body.append('image', file)

    try {
      await apiRequest(
        `/api/admin/products/${product.id}/image`,
        session.access_token,
        { method: 'POST', body },
      )
      setImageMessage('Image saved. Refresh the storefront to view it.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUploadingImage(false)
    }
  }

  async function removeImage() {
    if (!window.confirm('Remove this product image and use its placeholder instead?')) return
    setUploadingImage(true)
    setError('')
    setImageMessage('')
    try {
      await apiRequest(`/api/admin/products/${product.id}/image`, session.access_token, {
        method: 'DELETE',
      })
      setImageMessage('Image removed. The storefront will use the placeholder visual.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setUploadingImage(false)
    }
  }

  return (
    <article className="product-row">
      <div className="product-identity">
        <span className="product-category">{product.category?.name || 'Uncategorized'}</span>
        <h2>{product.name}</h2>
        <p>{product.description || 'No description added.'}</p>
      </div>
      <div className="product-metrics">
        <span>{product.variants.length} variant{product.variants.length === 1 ? '' : 's'}</span>
        <span>
          {product.variants.reduce(
            (total, variant) => total + (variant.inventory?.quantity_on_hand ?? 0),
            0,
          )}{' '}
          units
        </span>
      </div>
      <div className="product-controls">
        <label>
          Status
          <select disabled={!canEdit || saving} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="checkbox-label">
          <input
            checked={isFeatured}
            disabled={!canEdit || saving}
            type="checkbox"
            onChange={(event) => setIsFeatured(event.target.checked)}
          />
          Featured
        </label>
        {canEdit && (
          <button disabled={!hasChanges || saving} type="button" onClick={() => void saveProduct()}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        )}
        {canEdit && <button className="secondary-button" type="button" onClick={onEdit}>Edit details</button>}
        {canEdit && (
          <label className="image-upload-control">
            <span>{uploadingImage ? 'Uploading…' : 'Upload / replace image'}</span>
            <input
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingImage}
              type="file"
              onChange={(event) => void uploadImage(event)}
            />
          </label>
        )}
        {canEdit && <button className="secondary-button image-remove-button" disabled={uploadingImage} type="button" onClick={() => void removeImage()}>Remove image</button>}
        {imageMessage && <p className="inline-success">{imageMessage}</p>}
        {error && <p className="inline-error">{error}</p>}
      </div>
    </article>
  )
}

export default function ProductsPage() {
  const { profile, session } = useAuth()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const canEdit = profile?.role === 'manager' || profile?.role === 'admin'

  const loadProducts = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const [productData, categoryData] = await Promise.all([
        apiRequest('/api/admin/products', session.access_token),
        apiRequest('/api/admin/categories', session.access_token),
      ])
      setProducts(productData.products)
      setCategories(categoryData.categories)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [session.access_token])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProducts(), 0)
    return () => window.clearTimeout(timer)
  }, [loadProducts])

  function updateProduct(savedProduct) {
    setProducts((current) =>
      current.map((product) =>
        product.id === savedProduct.id ? { ...product, ...savedProduct } : product,
      ),
    )
  }

  function addProduct(product, warning) {
    setProducts((current) => [product, ...current])
    setCreating(false)
    setMessage(warning || `${product.name} was created successfully.`)
  }

  return (
    <>
      <header className="admin-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1>Products</h1>
          <p className="page-intro">Control product visibility and featured placement.</p>
        </div>
        <div className="header-actions">
          <span className="environment-badge">{products.length} products</span>
          {canEdit && <button className="primary-button" type="button" onClick={() => setCreating(true)}>Add product</button>}
        </div>
      </header>

      {!canEdit && <p className="notice">Your role has read-only product access.</p>}
      {message && <p className={message.includes('failed') ? 'notice warning' : 'notice success'}>{message}</p>}
      {creating && <ProductCreateForm categories={categories} session={session} onCancel={() => setCreating(false)} onCreated={addProduct} />}
      {editingId && (
        <ProductEditForm
          categories={categories}
          product={products.find((product) => product.id === editingId)}
          session={session}
          onCancel={() => setEditingId(null)}
          onReload={loadProducts}
          onSaved={updateProduct}
        />
      )}
      {status === 'loading' && <p className="loading-state">Loading products…</p>}
      {status === 'error' && (
        <div className="error-state">
          <p>{error}</p>
          <button type="button" onClick={() => void loadProducts()}>Try again</button>
        </div>
      )}
      {status === 'ready' && (
        <section className="data-list" aria-label="Products">
          {products.map((product) => (
            <ProductRow key={product.id} product={product} canEdit={canEdit} onEdit={() => setEditingId(product.id)} onSaved={updateProduct} />
          ))}
        </section>
      )}
    </>
  )
}
