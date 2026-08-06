import { Router } from 'express'
import { z } from 'zod'
import { getSupabaseAdmin } from '../database/supabase.js'
import { resolveOptionalUser } from '../middleware/auth.js'
import { calculateDiscountAmount } from '../lib/discounts.js'
import { calculateShippingAmount } from '../lib/shipping.js'
import { calculateTaxAmount } from '../lib/tax.js'

export const checkoutRouter = Router()

const checkoutSchema = z.object({
  checkoutAttemptId: z.uuid(),
  email: z.email().max(254),
  items: z
    .array(
      z.object({
        variantId: z.uuid(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(25),
  shippingAddress: z.object({
    recipientName: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(7).max(30),
    line1: z.string().trim().min(1).max(160),
    line2: z.string().trim().max(160).optional().default(''),
    city: z.string().trim().min(1).max(100),
    region: z.string().trim().max(100).optional().default(''),
    postalCode: z.string().trim().max(24).optional().default(''),
    countryCode: z.string().trim().length(2).transform((value) => value.toUpperCase()),
  }),
  notes: z.string().trim().max(1000).optional().default(''),
  paymentMethod: z.literal('cash_on_delivery'),
  discountCode: z.string().trim().max(32).optional().default(''),
})

const discountPreviewSchema = z.object({
  code: z.string().trim().min(3).max(32),
  items: checkoutSchema.shape.items,
})

const shippingPreviewSchema = z.object({
  region: z.string().trim().min(2).max(100),
  items: checkoutSchema.shape.items,
})

const taxPreviewSchema = z.object({
  region: z.string().trim().min(2).max(100),
  subtotal: z.number().min(0).max(100000000),
  discountAmount: z.number().min(0).max(100000000),
  shippingAmount: z.number().min(0).max(1000000),
})

checkoutRouter.post('/tax/preview', async (request, response) => {
  const parsed = taxPreviewSchema.safeParse(request.body)
  if (!parsed.success) { response.status(400).json({ error: 'The tax estimate could not be calculated' }); return }
  const supabase = getSupabaseAdmin()
  let { data: rule, error } = await supabase.from('tax_rules').select('*').eq('is_active', true).ilike('region', parsed.data.region).maybeSingle()
  if (error) { response.status(503).json({ error: 'The tax estimate could not be calculated' }); return }
  if (!rule) ({ data: rule, error } = await supabase.from('tax_rules').select('*').eq('is_active', true).is('region', null).maybeSingle())
  if (error) { response.status(503).json({ error: 'The tax estimate could not be calculated' }); return }
  if (!rule) { response.json({ tax: { amount: 0, taxableAmount: 0, ratePercent: 0, rule: null } }); return }
  const calculated = calculateTaxAmount(rule, parsed.data.subtotal, parsed.data.discountAmount, parsed.data.shippingAmount)
  response.json({ tax: { ...calculated, ratePercent: Number(rule.rate_percent), rule: rule.name } })
})

checkoutRouter.post('/shipping/preview', async (request, response) => {
  const parsed = shippingPreviewSchema.safeParse(request.body)
  if (!parsed.success) { response.status(400).json({ error: 'Select a valid shipping region' }); return }
  const supabase = getSupabaseAdmin()
  const variantIds = parsed.data.items.map((item) => item.variantId)
  const { data: variants, error: variantError } = await supabase.from('product_variants').select('id, price').in('id', variantIds).eq('is_active', true)
  if (variantError || variants.length !== variantIds.length) { response.status(409).json({ error: 'A cart item is no longer available' }); return }
  let { data: rule } = await supabase.from('shipping_rules').select('*').eq('is_active', true).ilike('region', parsed.data.region).maybeSingle()
  if (!rule) ({ data: rule } = await supabase.from('shipping_rules').select('*').eq('is_active', true).is('region', null).maybeSingle())
  if (!rule) { response.status(409).json({ error: 'Shipping is not configured for this region' }); return }
  const prices = new Map(variants.map((variant) => [variant.id, Number(variant.price)]))
  const subtotal = parsed.data.items.reduce((sum, item) => sum + prices.get(item.variantId) * item.quantity, 0)
  const amount = calculateShippingAmount(rule, subtotal)
  response.json({ shipping: { amount, rule: rule.name, freeShippingThreshold: rule.free_shipping_threshold === null ? null : Number(rule.free_shipping_threshold) } })
})

checkoutRouter.post('/discounts/preview', async (request, response) => {
  const parsed = discountPreviewSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Enter a valid discount code' })
    return
  }
  const variantIds = parsed.data.items.map((item) => item.variantId)
  const supabase = getSupabaseAdmin()
  const [{ data: variants, error: variantError }, { data: discount, error: discountError }] = await Promise.all([
    supabase.from('product_variants').select('id, price').in('id', variantIds).eq('is_active', true),
    supabase.from('discount_codes').select('*').eq('code', parsed.data.code.toUpperCase()).maybeSingle(),
  ])
  if (variantError || discountError) {
    response.status(503).json({ error: 'The discount could not be checked' })
    return
  }
  if (!discount || !discount.is_active) {
    response.status(404).json({ error: 'This discount code is not available' })
    return
  }
  const now = Date.now()
  if ((discount.starts_at && now < Date.parse(discount.starts_at)) || (discount.ends_at && now >= Date.parse(discount.ends_at))) {
    response.status(409).json({ error: 'This discount code is outside its valid dates' })
    return
  }
  if (discount.usage_limit !== null && discount.usage_count >= discount.usage_limit) {
    response.status(409).json({ error: 'This discount code has reached its usage limit' })
    return
  }
  const prices = new Map(variants.map((variant) => [variant.id, Number(variant.price)]))
  if (prices.size !== variantIds.length) {
    response.status(409).json({ error: 'A cart item is no longer available' })
    return
  }
  const subtotal = parsed.data.items.reduce((sum, item) => sum + prices.get(item.variantId) * item.quantity, 0)
  if (subtotal < Number(discount.minimum_subtotal)) {
    response.status(409).json({ error: `Spend at least PKR ${Number(discount.minimum_subtotal).toLocaleString('en-PK')} to use this code` })
    return
  }
  const amount = calculateDiscountAmount(discount, subtotal)
  response.json({ discount: { code: discount.code, amount, subtotal, grandTotal: subtotal - amount } })
})

checkoutRouter.post('/orders', resolveOptionalUser, async (request, response) => {
  const parsed = checkoutSchema.safeParse(request.body)

  if (!parsed.success) {
    response.status(400).json({
      error: 'Please check the checkout details and try again',
      details: z.flattenError(parsed.error).fieldErrors,
    })
    return
  }

  const variantIds = parsed.data.items.map((item) => item.variantId)
  if (new Set(variantIds).size !== variantIds.length) {
    response.status(400).json({ error: 'Duplicate cart items are not allowed' })
    return
  }

  const address = parsed.data.shippingAddress
  const authenticatedEmail = request.auth?.user.email?.toLowerCase()
  if (authenticatedEmail && authenticatedEmail !== parsed.data.email.toLowerCase()) {
    response.status(400).json({ error: 'Use the email address connected to your account' })
    return
  }

  const rpcArguments = {
    p_checkout_attempt_id: parsed.data.checkoutAttemptId,
    p_discount_code: parsed.data.discountCode || null,
    p_customer_email: parsed.data.email,
    p_items: parsed.data.items.map((item) => ({
      variant_id: item.variantId,
      quantity: item.quantity,
    })),
    p_notes: parsed.data.notes,
    p_payment_method: parsed.data.paymentMethod,
    p_user_id: request.auth?.user.id ?? null,
    p_shipping_address: {
      recipient_name: address.recipientName,
      phone: address.phone,
      line_1: address.line1,
      line_2: address.line2 || null,
      city: address.city,
      region: address.region || null,
      postal_code: address.postalCode || null,
      country_code: address.countryCode,
    },
  }
  const { data, error } = await getSupabaseAdmin().rpc(
    'create_checkout_order',
    rpcArguments,
  )

  if (error) {
    const customerConflict = error.code === 'P0001' || error.code === '23514'
    if (!customerConflict) {
      console.error('Checkout failed', error)
    }

    response.status(customerConflict ? 409 : 500).json({
      error: customerConflict
        ? error.message
        : 'The order could not be created. Please try again.',
    })
    return
  }

  const order = data[0]
  response.status(201).json({
    order: {
      id: order.order_id,
      orderNumber: order.order_number,
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discount_total),
      shippingTotal: Number(order.shipping_total),
      taxTotal: Number(order.tax_total),
      grandTotal: Number(order.grand_total),
      discountCode: order.discount_code,
      shippingRule: order.shipping_rule,
      taxRule: order.tax_rule,
      currency: 'PKR',
      status: 'pending',
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
    },
  })
})
