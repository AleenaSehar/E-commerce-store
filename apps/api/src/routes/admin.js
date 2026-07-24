import { Router } from 'express'
import { z } from 'zod'
import { getSupabaseAdmin } from '../database/supabase.js'
import {
  authenticateUser,
  requireRole,
  requireStaffRole,
} from '../middleware/auth.js'

export const adminRouter = Router()

const productUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().max(5000).optional(),
    categoryId: z.uuid().optional(),
    status: z.enum(['draft', 'active', 'archived']).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'At least one product field is required')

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

adminRouter.get('/session', authenticateUser, requireStaffRole, (request, response) => {
  response.json({
    user: {
      id: request.auth.user.id,
      email: request.auth.user.email,
      fullName: request.auth.profile.full_name,
      role: request.auth.profile.role,
    },
  })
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

  response.json({ products: data })
})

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
