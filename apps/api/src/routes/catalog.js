import { Router } from 'express'
import { z } from 'zod'
import { getSupabasePublic } from '../database/supabase.js'

export const catalogRouter = Router()

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160)

const productSelection = `
  id, slug, name, description, is_featured,
  category:categories!inner(id, slug, name, description),
  images:product_images(storage_path, alt_text, sort_order, is_primary),
  variants:product_variants(
    id, sku, name, price, compare_at_price, attributes,
    inventory:inventory_levels(available_quantity)
  )
`

function sendCatalogError(response, error, message) {
  console.error(message, error)
  response.status(503).json({ error: message })
}

function normalizeInventory(inventory) {
  if (Array.isArray(inventory)) {
    return inventory[0] || null
  }

  return inventory
}

function serializeProduct(product) {
  const primaryImage = product.images
    ?.slice()
    .sort((first, second) => Number(second.is_primary) - Number(first.is_primary) || first.sort_order - second.sort_order)[0]
  const imageUrl = primaryImage
    ? getSupabasePublic().storage.from('product-images').getPublicUrl(primaryImage.storage_path).data.publicUrl
    : null
  const variants = product.variants
    .map((variant) => {
      const inventory = normalizeInventory(variant.inventory)
      return {
        id: variant.id,
        sku: variant.sku,
        name: variant.name,
        price: Number(variant.price),
        currency: 'PKR',
        compareAtPrice:
          variant.compare_at_price === null ? null : Number(variant.compare_at_price),
        attributes: variant.attributes,
        availableQuantity: inventory?.available_quantity ?? 0,
      }
    })
    .sort((first, second) => first.price - second.price)

  const defaultVariant = variants.find((variant) => variant.availableQuantity > 0) || variants[0]

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    isFeatured: product.is_featured,
    category: product.category,
    variants,
    defaultVariant: defaultVariant || null,
    price: defaultVariant?.price ?? null,
    currency: 'PKR',
    icon: defaultVariant?.attributes?.icon || '✦',
    imageAlt: primaryImage?.alt_text || product.name,
    imageUrl,
    availableQuantity: variants.reduce(
      (total, variant) => total + variant.availableQuantity,
      0,
    ),
  }
}

catalogRouter.get('/categories', async (_request, response) => {
  const { data, error } = await getSupabasePublic()
    .from('categories')
    .select('id, slug, name, description, sort_order')
    .eq('is_active', true)
    .order('sort_order')
    .order('name')

  if (error) {
    sendCatalogError(response, error, 'The catalog categories are temporarily unavailable')
    return
  }

  response.json({
    categories: data.map(({ sort_order: _sortOrder, ...category }) => category),
  })
})

catalogRouter.get('/categories/:categorySlug', async (request, response) => {
  const slug = slugSchema.safeParse(request.params.categorySlug)
  if (!slug.success) {
    response.status(400).json({ error: 'The category identifier is invalid' })
    return
  }

  const supabase = getSupabasePublic()
  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, slug, name, description')
    .eq('slug', slug.data)
    .eq('is_active', true)
    .maybeSingle()

  if (categoryError) {
    sendCatalogError(response, categoryError, 'The category could not be loaded')
    return
  }

  if (!category) {
    response.status(404).json({ error: 'Category not found' })
    return
  }

  const { data: products, error: productsError } = await supabase
    .from('products')
    .select(productSelection)
    .eq('category_id', category.id)
    .eq('status', 'active')
    .eq('product_variants.is_active', true)
    .order('is_featured', { ascending: false })
    .order('name')

  if (productsError) {
    sendCatalogError(response, productsError, 'The category products could not be loaded')
    return
  }

  response.json({ category, products: products.map(serializeProduct) })
})

catalogRouter.get('/products/:productSlug', async (request, response) => {
  const slug = slugSchema.safeParse(request.params.productSlug)
  if (!slug.success) {
    response.status(400).json({ error: 'The product identifier is invalid' })
    return
  }

  const { data, error } = await getSupabasePublic()
    .from('products')
    .select(productSelection)
    .eq('slug', slug.data)
    .eq('status', 'active')
    .eq('product_variants.is_active', true)
    .maybeSingle()

  if (error) {
    sendCatalogError(response, error, 'The product could not be loaded')
    return
  }

  if (!data) {
    response.status(404).json({ error: 'Product not found' })
    return
  }

  response.json({ product: serializeProduct(data) })
})
