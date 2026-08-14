import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { z } from 'zod'
import { getSupabaseAdmin } from '../database/supabase.js'
import {
  authenticateUser,
  requireActiveStaff,
  requireAdminRole,
  requireRole,
  requireStaffRole,
} from '../middleware/auth.js'

export const adminRouter = Router()

adminRouter.use(authenticateUser, requireActiveStaff)

const staffInviteSchema = z.object({
  email: z.email(),
  fullName: z.string().trim().min(1).max(120),
  role: z.enum(['inventory_staff', 'manager', 'admin']),
})

const staffUpdateSchema = z.object({
  role: z.enum(['inventory_staff', 'manager', 'admin']),
  accessEnabled: z.boolean(),
})

const productUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().max(5000).optional(),
    categoryId: z.uuid().optional(),
    status: z.enum(['draft', 'active', 'archived']).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'At least one product field is required')

const productCreateSchema = z.object({
  categoryId: z.uuid(),
  slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).default(''),
  status: z.enum(['draft', 'active']).default('draft'),
  isFeatured: z.boolean().default(false),
  sku: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  variantName: z.string().trim().min(1).max(120),
  price: z.number().min(1).max(100000000),
  initialStock: z.number().int().min(0).max(100000),
  lowStockThreshold: z.number().int().min(0).max(100000),
  icon: z.string().trim().min(1).max(12).default('✦'),
})

const productDetailsSchema = z.object({
  categoryId: z.uuid(),
  slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000).default(''),
  status: z.enum(['draft', 'active', 'archived']),
  isFeatured: z.boolean(),
  variantId: z.uuid(),
  sku: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  variantName: z.string().trim().min(1).max(120),
  price: z.number().min(1).max(100000000),
  compareAtPrice: z.number().min(1).max(100000000).nullable(),
  isActive: z.boolean(),
  lowStockThreshold: z.number().int().min(0).max(100000),
  icon: z.string().trim().min(1).max(12),
}).refine(
  (value) => value.compareAtPrice === null || value.compareAtPrice > value.price,
  { message: 'Compare-at price must be greater than the selling price', path: ['compareAtPrice'] },
)

const variantCreateSchema = z.object({
  sku: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  variantName: z.string().trim().min(1).max(120),
  price: z.number().min(1).max(100000000),
  compareAtPrice: z.number().min(1).max(100000000).nullable(),
  lowStockThreshold: z.number().int().min(0).max(100000),
  icon: z.string().trim().min(1).max(12),
  initialStock: z.number().int().min(0).max(100000),
}).refine(
  (value) => value.compareAtPrice === null || value.compareAtPrice > value.price,
  { message: 'Compare-at price must be greater than the selling price', path: ['compareAtPrice'] },
)

const categorySchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(1000).default(''),
  sortOrder: z.number().int().min(0).max(10000),
})

const categoryUpdateSchema = categorySchema.extend({ isActive: z.boolean() })

const discountSchema = z.object({
  code: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  description: z.string().trim().max(500).default(''),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive().max(100000000),
  minimumSubtotal: z.number().min(0).max(100000000),
  maximumDiscount: z.number().positive().max(100000000).nullable(),
  usageLimit: z.number().int().positive().max(1000000).nullable(),
  startsAt: z.iso.datetime().nullable(),
  endsAt: z.iso.datetime().nullable(),
  isActive: z.boolean(),
}).refine((value) => value.discountType !== 'percentage' || value.discountValue <= 100, {
  message: 'Percentage discounts cannot exceed 100%', path: ['discountValue'],
}).refine((value) => !value.startsAt || !value.endsAt || value.endsAt > value.startsAt, {
  message: 'The end date must be after the start date', path: ['endsAt'],
})

const shippingRuleSchema = z.object({
  name: z.string().trim().min(1).max(120),
  region: z.string().trim().min(1).max(100).nullable(),
  shippingFee: z.number().min(0).max(1000000),
  freeShippingThreshold: z.number().positive().max(100000000).nullable(),
  isActive: z.boolean(),
})

const taxRuleSchema = z.object({
  name: z.string().trim().min(1).max(120),
  region: z.string().trim().min(1).max(100).nullable(),
  ratePercent: z.number().min(0).max(100),
  includesShipping: z.boolean(),
  isActive: z.boolean(),
})

const allowedProductImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    callback(
      allowedProductImageTypes.has(file.mimetype)
        ? null
        : new Error('Use a JPEG, PNG, or WebP image'),
      allowedProductImageTypes.has(file.mimetype),
    )
  },
})

function receiveProductImage(request, response, next) {
  productImageUpload.single('image')(request, response, (error) => {
    if (error) {
      response.status(400).json({
        error: error.code === 'LIMIT_FILE_SIZE'
          ? 'Product images must be 5 MB or smaller'
          : error.message,
      })
      return
    }
    next()
  })
}

const inventoryAdjustmentSchema = z.object({
  quantityChange: z.number().int().min(-100000).max(100000).refine((value) => value !== 0),
  movementType: z.enum(['purchase', 'return', 'adjustment', 'damage']),
  notes: z.string().trim().min(3).max(500),
})

const movementQuerySchema = z.object({
  variantId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
})

const orderQuerySchema = z.object({
  status: z
    .enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .optional(),
  search: z.string().trim().max(100).regex(/^[a-zA-Z0-9@._+\- ]*$/).optional().default(''),
})

const orderStatusSchema = z.object({
  status: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
})

function sendValidationError(response, result) {
  response.status(400).json({
    error: 'The request data is invalid',
    details: z.flattenError(result.error).fieldErrors,
  })
}

function sendDatabaseError(response, error, fallbackMessage) {
  console.error(fallbackMessage, error)
  response.status(500).json({ error: fallbackMessage })
}

function withAdminImageUrl(product) {
  const primaryImage = product.images?.find(
    (image) => image.is_primary && image.variant_id === null,
  )
  const imageUrl = primaryImage
    ? getSupabaseAdmin().storage
        .from('product-images')
        .getPublicUrl(primaryImage.storage_path).data.publicUrl
    : null

  return {
    ...product,
    imageAlt: primaryImage?.alt_text || product.name,
    imageUrl,
  }
}

adminRouter.get('/session', requireStaffRole, (request, response) => {
  response.json({
    user: {
      id: request.auth.user.id,
      email: request.auth.user.email,
      fullName: request.auth.profile.full_name,
      role: request.auth.profile.role,
    },
  })
})

adminRouter.get('/team', requireAdminRole, async (_request, response) => {
  const supabase = getSupabaseAdmin()
  const [{ data: profiles, error: profileError }, { data: authData, error: authError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, role, staff_access_enabled, created_at, updated_at')
      .in('role', ['inventory_staff', 'manager', 'admin'])
      .order('created_at'),
    supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ])

  if (profileError || authError) {
    sendDatabaseError(response, profileError || authError, 'The staff directory could not be loaded')
    return
  }

  const emails = new Map(authData.users.map((user) => [user.id, user.email]))
  response.json({
    staff: profiles.map((profile) => ({ ...profile, email: emails.get(profile.id) || null })),
  })
})

adminRouter.post('/team/invitations', requireAdminRole, async (request, response) => {
  const result = staffInviteSchema.safeParse(request.body)
  if (!result.success) {
    sendValidationError(response, result)
    return
  }

  const supabase = getSupabaseAdmin()
  const { data, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(
    result.data.email.toLowerCase(),
    {
      data: { full_name: result.data.fullName },
      redirectTo: process.env.STAFF_INVITE_REDIRECT_URL || 'http://localhost:5174',
    },
  )

  if (inviteError || !data.user) {
    response.status(inviteError?.status === 422 ? 409 : 500).json({
      error: inviteError?.message || 'The staff invitation could not be created',
    })
    return
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      full_name: result.data.fullName,
      role: result.data.role,
      staff_access_enabled: true,
    })
    .eq('id', data.user.id)

  if (profileError) {
    sendDatabaseError(response, profileError, 'The invitation was sent, but its staff profile could not be assigned')
    return
  }

  await supabase.from('audit_logs').insert({
    actor_id: request.auth.user.id,
    action: 'staff.invited',
    entity_type: 'profile',
    entity_id: data.user.id,
    new_values: { email: result.data.email.toLowerCase(), role: result.data.role, staff_access_enabled: true },
  })

  response.status(201).json({ staffId: data.user.id })
})

adminRouter.patch('/team/:profileId', requireAdminRole, async (request, response) => {
  const params = z.object({ profileId: z.uuid() }).safeParse(request.params)
  const body = staffUpdateSchema.safeParse(request.body)
  if (!params.success || !body.success) {
    sendValidationError(response, !params.success ? params : body)
    return
  }

  const { data, error } = await getSupabaseAdmin().rpc('manage_staff_member', {
    p_actor_id: request.auth.user.id,
    p_target_id: params.data.profileId,
    p_role: body.data.role,
    p_access_enabled: body.data.accessEnabled,
  })

  if (error) {
    const safeMessage = ['Only an active administrator can manage staff', 'The selected profile is not a staff member', 'The last active administrator cannot be demoted or suspended', 'You cannot suspend your own staff access'].find((message) => error.message.includes(message))
    response.status(safeMessage ? 409 : 500).json({ error: safeMessage || 'The staff member could not be updated' })
    return
  }

  response.json({ staff: data })
})

adminRouter.get('/summary', authenticateUser, requireStaffRole, async (_request, response) => {
  const supabase = getSupabaseAdmin()
  const [productsResult, inventoryResult, ordersResult] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).neq('status', 'archived'),
    supabase.from('inventory_levels').select('available_quantity, low_stock_threshold'),
    supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'confirmed', 'processing']),
  ])

  const error = productsResult.error || inventoryResult.error || ordersResult.error
  if (error) {
    sendDatabaseError(response, error, 'Store summary could not be loaded')
    return
  }

  response.json({
    productCount: productsResult.count ?? 0,
    lowStockCount: inventoryResult.data.filter(
      (item) => item.available_quantity <= item.low_stock_threshold,
    ).length,
    openOrderCount: ordersResult.count ?? 0,
  })
})

adminRouter.get('/products', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin()
    .from('products')
    .select(`
      id, slug, name, description, status, is_featured, created_at, updated_at,
      category:categories(id, name, slug),
      images:product_images(storage_path, alt_text, sort_order, is_primary, variant_id),
      variants:product_variants(
        id, sku, name, price, compare_at_price, attributes, is_active,
        inventory:inventory_levels(
          quantity_on_hand, quantity_reserved, available_quantity,
          low_stock_threshold, updated_at
        )
      )
    `)
    .order('created_at', { ascending: false })

  if (error) {
    sendDatabaseError(response, error, 'Products could not be loaded')
    return
  }

  response.json({ products: data.map(withAdminImageUrl) })
})

adminRouter.get('/categories', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin()
    .from('categories')
    .select('id, name, slug')
    .eq('is_active', true)
    .order('sort_order')
    .order('name')

  if (error) {
    sendDatabaseError(response, error, 'Categories could not be loaded')
    return
  }

  response.json({ categories: data })
})

adminRouter.get('/categories/manage', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin()
    .from('categories')
    .select('id, slug, name, description, is_active, sort_order, created_at, products(id, status)')
    .is('parent_id', null)
    .order('sort_order')
    .order('name')

  if (error) {
    sendDatabaseError(response, error, 'Categories could not be loaded')
    return
  }

  response.json({
    categories: data.map(({ products, ...category }) => ({
      ...category,
      activeProductCount: products.filter((product) => product.status === 'active').length,
      productCount: products.length,
    })),
  })
})

adminRouter.post(
  '/categories',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const parsed = categorySchema.safeParse(request.body)
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }
    const input = parsed.data
    const { data, error } = await getSupabaseAdmin().rpc('create_catalog_category', {
      p_actor_id: request.auth.user.id,
      p_description: input.description,
      p_name: input.name,
      p_slug: input.slug,
      p_sort_order: input.sortOrder,
    })
    if (error) {
      response.status(error.code === '23505' ? 409 : error.code === 'P0001' ? 400 : 500).json({
        error: error.code === '23505' ? 'That category slug is already in use' : error.code === 'P0001' ? error.message : 'Category could not be created',
      })
      return
    }
    response.status(201).json({ category: data[0] })
  },
)

adminRouter.patch(
  '/categories/:categoryId',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const categoryId = z.uuid().safeParse(request.params.categoryId)
    const parsed = categoryUpdateSchema.safeParse(request.body)
    if (!categoryId.success) {
      response.status(400).json({ error: 'The category identifier is invalid' })
      return
    }
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }
    const input = parsed.data
    const { error } = await getSupabaseAdmin().rpc('update_catalog_category', {
      p_actor_id: request.auth.user.id,
      p_category_id: categoryId.data,
      p_description: input.description,
      p_is_active: input.isActive,
      p_name: input.name,
      p_slug: input.slug,
      p_sort_order: input.sortOrder,
    })
    if (error) {
      response.status(error.code === '23505' ? 409 : error.code === 'P0001' ? 409 : 500).json({
        error: error.code === '23505' ? 'That category slug is already in use' : error.code === 'P0001' ? error.message : 'Category could not be updated',
      })
      return
    }
    response.json({ category: { id: categoryId.data } })
  },
)

adminRouter.get('/discounts', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin().from('discount_codes').select('*').order('created_at', { ascending: false })
  if (error) {
    sendDatabaseError(response, error, 'Discount codes could not be loaded')
    return
  }
  response.json({ discounts: data })
})

adminRouter.post('/discounts', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const parsed = discountSchema.safeParse(request.body)
  if (!parsed.success) {
    sendValidationError(response, parsed)
    return
  }
  const input = parsed.data
  const { data, error } = await getSupabaseAdmin().from('discount_codes').insert({
    code: input.code.toUpperCase(), description: input.description,
    discount_type: input.discountType, discount_value: input.discountValue,
    minimum_subtotal: input.minimumSubtotal, maximum_discount: input.maximumDiscount,
    usage_limit: input.usageLimit, starts_at: input.startsAt, ends_at: input.endsAt,
    is_active: input.isActive,
  }).select('*').single()
  if (error) {
    response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'That discount code already exists' : 'Discount code could not be created' })
    return
  }
  await getSupabaseAdmin().from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'discount.created', entity_type: 'discount', entity_id: data.id, new_values: data })
  response.status(201).json({ discount: data })
})

adminRouter.patch('/discounts/:discountId', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const discountId = z.uuid().safeParse(request.params.discountId)
  const parsed = discountSchema.safeParse(request.body)
  if (!discountId.success) {
    response.status(400).json({ error: 'The discount identifier is invalid' })
    return
  }
  if (!parsed.success) {
    sendValidationError(response, parsed)
    return
  }
  const supabase = getSupabaseAdmin()
  const { data: previous } = await supabase.from('discount_codes').select('*').eq('id', discountId.data).maybeSingle()
  if (!previous) {
    response.status(404).json({ error: 'Discount code not found' })
    return
  }
  const input = parsed.data
  const { data, error } = await supabase.from('discount_codes').update({
    code: input.code.toUpperCase(), description: input.description,
    discount_type: input.discountType, discount_value: input.discountValue,
    minimum_subtotal: input.minimumSubtotal, maximum_discount: input.maximumDiscount,
    usage_limit: input.usageLimit, starts_at: input.startsAt, ends_at: input.endsAt,
    is_active: input.isActive,
  }).eq('id', discountId.data).select('*').single()
  if (error) {
    response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'That discount code already exists' : 'Discount code could not be updated' })
    return
  }
  await supabase.from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'discount.updated', entity_type: 'discount', entity_id: data.id, old_values: previous, new_values: data })
  response.json({ discount: data })
})

adminRouter.get('/shipping-rules', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin().from('shipping_rules').select('*').order('region', { ascending: true, nullsFirst: true })
  if (error) { sendDatabaseError(response, error, 'Shipping rules could not be loaded'); return }
  response.json({ rules: data })
})

adminRouter.post('/shipping-rules', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const parsed = shippingRuleSchema.safeParse(request.body)
  if (!parsed.success) { sendValidationError(response, parsed); return }
  const input = parsed.data
  const { data, error } = await getSupabaseAdmin().from('shipping_rules').insert({ name: input.name, region: input.region, shipping_fee: input.shippingFee, free_shipping_threshold: input.freeShippingThreshold, is_active: input.isActive }).select('*').single()
  if (error) { response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'An active shipping rule already exists for this region' : 'Shipping rule could not be created' }); return }
  await getSupabaseAdmin().from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'shipping_rule.created', entity_type: 'shipping_rule', entity_id: data.id, new_values: data })
  response.status(201).json({ rule: data })
})

adminRouter.patch('/shipping-rules/:ruleId', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const ruleId = z.uuid().safeParse(request.params.ruleId); const parsed = shippingRuleSchema.safeParse(request.body)
  if (!ruleId.success) { response.status(400).json({ error: 'The shipping rule identifier is invalid' }); return }
  if (!parsed.success) { sendValidationError(response, parsed); return }
  const supabase = getSupabaseAdmin(); const { data: previous } = await supabase.from('shipping_rules').select('*').eq('id', ruleId.data).maybeSingle()
  if (!previous) { response.status(404).json({ error: 'Shipping rule not found' }); return }
  const input = parsed.data
  const { data, error } = await supabase.from('shipping_rules').update({ name: input.name, region: input.region, shipping_fee: input.shippingFee, free_shipping_threshold: input.freeShippingThreshold, is_active: input.isActive }).eq('id', ruleId.data).select('*').single()
  if (error) { response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'An active shipping rule already exists for this region' : 'Shipping rule could not be updated' }); return }
  await supabase.from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'shipping_rule.updated', entity_type: 'shipping_rule', entity_id: data.id, old_values: previous, new_values: data })
  response.json({ rule: data })
})

adminRouter.get('/tax-rules', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin().from('tax_rules').select('*').order('region', { ascending: true, nullsFirst: true })
  if (error) { sendDatabaseError(response, error, 'Tax rules could not be loaded'); return }
  response.json({ rules: data })
})

adminRouter.post('/tax-rules', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const parsed = taxRuleSchema.safeParse(request.body)
  if (!parsed.success) { sendValidationError(response, parsed); return }
  const input = parsed.data
  const { data, error } = await getSupabaseAdmin().from('tax_rules').insert({ name: input.name, region: input.region, rate_percent: input.ratePercent, includes_shipping: input.includesShipping, is_active: input.isActive }).select('*').single()
  if (error) { response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'An active tax rule already exists for this region' : 'Tax rule could not be created' }); return }
  await getSupabaseAdmin().from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'tax_rule.created', entity_type: 'tax_rule', entity_id: data.id, new_values: data })
  response.status(201).json({ rule: data })
})

adminRouter.patch('/tax-rules/:ruleId', authenticateUser, requireRole('manager', 'admin'), async (request, response) => {
  const ruleId = z.uuid().safeParse(request.params.ruleId); const parsed = taxRuleSchema.safeParse(request.body)
  if (!ruleId.success) { response.status(400).json({ error: 'The tax rule identifier is invalid' }); return }
  if (!parsed.success) { sendValidationError(response, parsed); return }
  const supabase = getSupabaseAdmin(); const { data: previous } = await supabase.from('tax_rules').select('*').eq('id', ruleId.data).maybeSingle()
  if (!previous) { response.status(404).json({ error: 'Tax rule not found' }); return }
  const input = parsed.data
  const { data, error } = await supabase.from('tax_rules').update({ name: input.name, region: input.region, rate_percent: input.ratePercent, includes_shipping: input.includesShipping, is_active: input.isActive }).eq('id', ruleId.data).select('*').single()
  if (error) { response.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'An active tax rule already exists for this region' : 'Tax rule could not be updated' }); return }
  await supabase.from('audit_logs').insert({ actor_id: request.auth.user.id, action: 'tax_rule.updated', entity_type: 'tax_rule', entity_id: data.id, old_values: previous, new_values: data })
  response.json({ rule: data })
})

adminRouter.post(
  '/products',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const parsed = productCreateSchema.safeParse(request.body)
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const input = parsed.data
    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase.rpc('create_catalog_product', {
      p_actor_id: request.auth.user.id,
      p_category_id: input.categoryId,
      p_description: input.description,
      p_icon: input.icon,
      p_initial_stock: input.initialStock,
      p_is_featured: input.isFeatured,
      p_low_stock_threshold: input.lowStockThreshold,
      p_name: input.name,
      p_price: input.price,
      p_sku: input.sku,
      p_slug: input.slug,
      p_status: input.status,
      p_variant_name: input.variantName,
    })

    if (error) {
      if (error.code === '23505') {
        response.status(409).json({ error: 'That product slug or SKU is already in use' })
        return
      }
      if (error.code === 'P0001') {
        response.status(400).json({ error: error.message })
        return
      }
      sendDatabaseError(response, error, 'Product could not be created')
      return
    }

    const created = data[0]
    const { data: product, error: productError } = await supabase
      .from('products')
      .select(`
        id, slug, name, description, status, is_featured, created_at, updated_at,
        category:categories(id, name, slug),
        images:product_images(storage_path, alt_text, sort_order, is_primary, variant_id),
        variants:product_variants(
          id, sku, name, price, compare_at_price, attributes, is_active,
          inventory:inventory_levels(
            quantity_on_hand, quantity_reserved, available_quantity,
            low_stock_threshold, updated_at
          )
        )
      `)
      .eq('id', created.product_id)
      .single()

    if (productError) {
      sendDatabaseError(response, productError, 'Created product could not be loaded')
      return
    }

    response.status(201).json({ product: withAdminImageUrl(product) })
  },
)

adminRouter.post(
  '/products/:productId/image',
  authenticateUser,
  requireRole('manager', 'admin'),
  receiveProductImage,
  async (request, response) => {
    const productId = z.uuid().safeParse(request.params.productId)
    if (!productId.success) {
      response.status(400).json({ error: 'The product identifier is invalid' })
      return
    }
    if (!request.file) {
      response.status(400).json({ error: 'Select a product image to upload' })
      return
    }

    const supabase = getSupabaseAdmin()
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, name')
      .eq('id', productId.data)
      .maybeSingle()

    if (productError || !product) {
      response.status(404).json({ error: 'Product not found' })
      return
    }

    const extension = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }[request.file.mimetype]
    const storagePath = `${product.id}/${randomUUID()}.${extension}`
    const bucket = supabase.storage.from('product-images')
    const { error: uploadError } = await bucket.upload(storagePath, request.file.buffer, {
      cacheControl: '3600',
      contentType: request.file.mimetype,
      upsert: false,
    })

    if (uploadError) {
      sendDatabaseError(response, uploadError, 'Product image could not be uploaded')
      return
    }

    const { data: existingImage } = await supabase
      .from('product_images')
      .select('id, storage_path')
      .eq('product_id', product.id)
      .is('variant_id', null)
      .eq('is_primary', true)
      .maybeSingle()

    const imageValues = {
      alt_text: product.name,
      is_primary: true,
      product_id: product.id,
      sort_order: 0,
      storage_path: storagePath,
      variant_id: null,
    }
    const imageResult = existingImage
      ? await supabase
          .from('product_images')
          .update(imageValues)
          .eq('id', existingImage.id)
          .select('id, storage_path, alt_text')
          .single()
      : await supabase
          .from('product_images')
          .insert(imageValues)
          .select('id, storage_path, alt_text')
          .single()

    if (imageResult.error) {
      await bucket.remove([storagePath])
      sendDatabaseError(response, imageResult.error, 'Product image record could not be saved')
      return
    }

    if (existingImage?.storage_path) {
      const { error: cleanupError } = await bucket.remove([existingImage.storage_path])
      if (cleanupError) {
        console.error('Previous product image could not be removed', cleanupError)
      }
    }

    const { data: publicImage } = bucket.getPublicUrl(storagePath)
    response.status(201).json({
      image: {
        ...imageResult.data,
        url: publicImage.publicUrl,
      },
    })
  },
)

adminRouter.delete(
  '/products/:productId/image',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const productId = z.uuid().safeParse(request.params.productId)
    if (!productId.success) {
      response.status(400).json({ error: 'The product identifier is invalid' })
      return
    }

    const supabase = getSupabaseAdmin()
    const { data: image, error } = await supabase
      .from('product_images')
      .select('id, storage_path')
      .eq('product_id', productId.data)
      .is('variant_id', null)
      .eq('is_primary', true)
      .maybeSingle()

    if (error) {
      sendDatabaseError(response, error, 'Product image could not be loaded')
      return
    }
    if (!image) {
      response.status(404).json({ error: 'This product does not have an uploaded image' })
      return
    }

    const { error: deleteError } = await supabase.from('product_images').delete().eq('id', image.id)
    if (deleteError) {
      sendDatabaseError(response, deleteError, 'Product image could not be removed')
      return
    }

    const { error: storageError } = await supabase.storage.from('product-images').remove([image.storage_path])
    if (storageError) console.error('Removed image record, but storage cleanup failed', storageError)

    await supabase.from('audit_logs').insert({
      actor_id: request.auth.user.id,
      action: 'product.image_removed',
      entity_type: 'product',
      entity_id: productId.data,
      old_values: image,
    })
    response.status(204).end()
  },
)

adminRouter.patch(
  '/products/:productId/details',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const productId = z.uuid().safeParse(request.params.productId)
    const parsed = productDetailsSchema.safeParse(request.body)
    if (!productId.success) {
      response.status(400).json({ error: 'The product identifier is invalid' })
      return
    }
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const input = parsed.data
    const supabase = getSupabaseAdmin()
    const { error } = await supabase.rpc('update_catalog_product_variant', {
      p_actor_id: request.auth.user.id,
      p_category_id: input.categoryId,
      p_compare_at_price: input.compareAtPrice,
      p_description: input.description,
      p_icon: input.icon,
      p_is_active: input.isActive,
      p_is_featured: input.isFeatured,
      p_low_stock_threshold: input.lowStockThreshold,
      p_name: input.name,
      p_price: input.price,
      p_product_id: productId.data,
      p_sku: input.sku,
      p_slug: input.slug,
      p_status: input.status,
      p_variant_id: input.variantId,
      p_variant_name: input.variantName,
    })

    if (error) {
      if (error.code === '23505') {
        response.status(409).json({ error: 'That product slug or SKU is already in use' })
        return
      }
      if (error.code === 'P0001' || error.code === '23514') {
        response.status(400).json({ error: error.message })
        return
      }
      sendDatabaseError(response, error, 'Product details could not be updated')
      return
    }

    const { data: product, error: loadError } = await supabase
      .from('products')
      .select(`
        id, slug, name, description, status, is_featured, created_at, updated_at,
        category:categories(id, name, slug),
        images:product_images(storage_path, alt_text, sort_order, is_primary, variant_id),
        variants:product_variants(
          id, sku, name, price, compare_at_price, attributes, is_active,
          inventory:inventory_levels(
            quantity_on_hand, quantity_reserved, available_quantity,
            low_stock_threshold, updated_at
          )
        )
      `)
      .eq('id', productId.data)
      .single()
    if (loadError) {
      sendDatabaseError(response, loadError, 'Updated product could not be loaded')
      return
    }
    response.json({ product: withAdminImageUrl(product) })
  },
)

adminRouter.post(
  '/products/:productId/variants',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const productId = z.uuid().safeParse(request.params.productId)
    const parsed = variantCreateSchema.safeParse(request.body)
    if (!productId.success) {
      response.status(400).json({ error: 'The product identifier is invalid' })
      return
    }
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const input = parsed.data
    const { data, error } = await getSupabaseAdmin().rpc('create_product_variant', {
      p_actor_id: request.auth.user.id,
      p_compare_at_price: input.compareAtPrice,
      p_icon: input.icon,
      p_initial_stock: input.initialStock,
      p_low_stock_threshold: input.lowStockThreshold,
      p_price: input.price,
      p_product_id: productId.data,
      p_sku: input.sku,
      p_variant_name: input.variantName,
    })
    if (error) {
      if (error.code === '23505') {
        response.status(409).json({ error: 'That SKU is already in use' })
        return
      }
      response.status(error.code === 'P0001' ? 400 : 500).json({
        error: error.code === 'P0001' ? error.message : 'Variant could not be created',
      })
      return
    }
    response.status(201).json({ variant: data[0] })
  },
)

adminRouter.patch(
  '/products/:productId',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const parsed = productUpdateSchema.safeParse(request.body)
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const productId = z.uuid().safeParse(request.params.productId)
    if (!productId.success) {
      response.status(400).json({ error: 'The product identifier is invalid' })
      return
    }

    const supabase = getSupabaseAdmin()
    const { data: existingProduct, error: existingError } = await supabase
      .from('products')
      .select('id, name, description, category_id, status, is_featured')
      .eq('id', productId.data)
      .single()

    if (existingError || !existingProduct) {
      response.status(404).json({ error: 'Product not found' })
      return
    }

    const changes = {
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.categoryId !== undefined && { category_id: parsed.data.categoryId }),
      ...(parsed.data.status !== undefined && { status: parsed.data.status }),
      ...(parsed.data.isFeatured !== undefined && { is_featured: parsed.data.isFeatured }),
    }

    const { data: product, error: updateError } = await supabase
      .from('products')
      .update(changes)
      .eq('id', productId.data)
      .select('id, slug, name, description, status, is_featured, updated_at')
      .single()

    if (updateError) {
      sendDatabaseError(response, updateError, 'Product could not be updated')
      return
    }

    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_id: request.auth.user.id,
      action: 'product.updated',
      entity_type: 'product',
      entity_id: productId.data,
      old_values: existingProduct,
      new_values: product,
    })

    if (auditError) {
      console.error('Product audit record could not be written', auditError)
    }

    response.json({ product })
  },
)

adminRouter.get('/inventory', authenticateUser, requireStaffRole, async (_request, response) => {
  const { data, error } = await getSupabaseAdmin()
    .from('product_variants')
    .select(`
      id, sku, name, price, is_active,
      product:products!inner(id, name, status),
      inventory:inventory_levels!inner(
        quantity_on_hand, quantity_reserved, available_quantity,
        low_stock_threshold, updated_at
      )
    `)
    .order('sku')

  if (error) {
    sendDatabaseError(response, error, 'Inventory could not be loaded')
    return
  }

  response.json({ inventory: data })
})

adminRouter.get('/orders', authenticateUser, requireStaffRole, async (request, response) => {
  const parsed = orderQuerySchema.safeParse(request.query)
  if (!parsed.success) {
    sendValidationError(response, parsed)
    return
  }

  let query = getSupabaseAdmin()
    .from('orders')
    .select(`
      id, order_number, customer_email, status, payment_method, payment_status, currency,
      grand_total, placed_at, created_at,
      items:order_items(id)
    `)
    .order('created_at', { ascending: false })
    .limit(100)

  if (parsed.data.status) {
    query = query.eq('status', parsed.data.status)
  }

  if (parsed.data.search) {
    const term = `%${parsed.data.search}%`
    query = query.or(`order_number.ilike.${term},customer_email.ilike.${term}`)
  }

  const { data, error } = await query
  if (error) {
    sendDatabaseError(response, error, 'Orders could not be loaded')
    return
  }

  response.json({
    orders: data.map(({ items, ...order }) => ({ ...order, itemCount: items.length })),
  })
})

adminRouter.get('/orders/:orderId', authenticateUser, requireStaffRole, async (request, response) => {
  const orderId = z.uuid().safeParse(request.params.orderId)
  if (!orderId.success) {
    response.status(400).json({ error: 'The order identifier is invalid' })
    return
  }

  const { data, error } = await getSupabaseAdmin()
    .from('orders')
    .select(`
      id, order_number, customer_email, status, payment_method, payment_status, currency,
      subtotal, discount_total, shipping_total, tax_total, grand_total,
      shipping_address, notes, placed_at, created_at, updated_at,
      items:order_items(
        id, product_name, variant_name, sku, quantity, unit_price, line_total
      )
    `)
    .eq('id', orderId.data)
    .maybeSingle()

  if (error) {
    sendDatabaseError(response, error, 'The order could not be loaded')
    return
  }

  if (!data) {
    response.status(404).json({ error: 'Order not found' })
    return
  }

  response.json({ order: data })
})

adminRouter.patch(
  '/orders/:orderId/status',
  authenticateUser,
  requireRole('manager', 'admin'),
  async (request, response) => {
    const orderId = z.uuid().safeParse(request.params.orderId)
    const parsed = orderStatusSchema.safeParse(request.body)

    if (!orderId.success) {
      response.status(400).json({ error: 'The order identifier is invalid' })
      return
    }

    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const { data, error } = await getSupabaseAdmin().rpc('transition_order_status', {
      p_actor_id: request.auth.user.id,
      p_next_status: parsed.data.status,
      p_order_id: orderId.data,
    })

    if (error) {
      const transitionConflict = error.code === 'P0001' || error.code === '23514'
      response.status(transitionConflict ? 409 : 500).json({
        error: transitionConflict ? error.message : 'The order status could not be updated',
      })
      return
    }

    response.json({ order: data[0] })
  },
)

adminRouter.post(
  '/inventory/:variantId/adjustments',
  authenticateUser,
  requireStaffRole,
  async (request, response) => {
    const variantId = z.uuid().safeParse(request.params.variantId)
    const parsed = inventoryAdjustmentSchema.safeParse(request.body)

    if (!variantId.success) {
      response.status(400).json({ error: 'The variant identifier is invalid' })
      return
    }

    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    const { data, error } = await getSupabaseAdmin().rpc('adjust_inventory', {
      p_actor_id: request.auth.user.id,
      p_movement_type: parsed.data.movementType,
      p_notes: parsed.data.notes,
      p_quantity_change: parsed.data.quantityChange,
      p_variant_id: variantId.data,
    })

    if (error) {
      const isConstraintError = error.code === 'P0001' || error.code === '23514'
      response.status(isConstraintError ? 409 : 500).json({
        error: isConstraintError ? error.message : 'Inventory could not be adjusted',
      })
      return
    }

    response.json({ inventory: data[0] })
  },
)

adminRouter.get(
  '/inventory-movements',
  authenticateUser,
  requireStaffRole,
  async (request, response) => {
    const parsed = movementQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      sendValidationError(response, parsed)
      return
    }

    let query = getSupabaseAdmin()
      .from('stock_movements')
      .select(`
        id, movement_type, quantity_change, quantity_after, notes, created_at,
        variant:product_variants!inner(id, sku, name, product:products!inner(id, name)),
        actor:profiles(id, full_name)
      `)
      .order('created_at', { ascending: false })
      .limit(parsed.data.limit)

    if (parsed.data.variantId) {
      query = query.eq('variant_id', parsed.data.variantId)
    }

    const { data, error } = await query
    if (error) {
      sendDatabaseError(response, error, 'Inventory history could not be loaded')
      return
    }

    response.json({ movements: data })
  },
)
