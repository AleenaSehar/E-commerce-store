import { Router } from 'express'
import { z } from 'zod'
import { getSupabaseAdmin } from '../database/supabase.js'
import { authenticateUser } from '../middleware/auth.js'

export const ordersRouter = Router()

ordersRouter.get('/mine', authenticateUser, async (request, response) => {
  const { data, error } = await getSupabaseAdmin()
    .from('orders')
    .select(`
      id, order_number, status, payment_method, payment_status, currency, grand_total, placed_at, created_at,
      items:order_items(id, product_name, variant_name, quantity, unit_price, line_total)
    `)
    .eq('user_id', request.auth.user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Customer orders could not be loaded', error)
    response.status(500).json({ error: 'Your orders could not be loaded' })
    return
  }

  response.json({ orders: data })
})

const trackingWindowMs = 15 * 60 * 1000
const trackingAttemptLimit = 20
const trackingAttempts = new Map()

const trackingSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().regex(/^SS-\d{8}-\d{6}$/),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
})

ordersRouter.post('/track', async (request, response) => {
  const now = Date.now()
  const recentAttempts = (trackingAttempts.get(request.ip) || []).filter(
    (attemptedAt) => now - attemptedAt < trackingWindowMs,
  )

  if (recentAttempts.length >= trackingAttemptLimit) {
    response.status(429).json({ error: 'Too many tracking attempts. Please try again later.' })
    return
  }

  recentAttempts.push(now)
  trackingAttempts.set(request.ip, recentAttempts)
  if (trackingAttempts.size > 1000) {
    for (const [ip, attempts] of trackingAttempts) {
      if (attempts.every((attemptedAt) => now - attemptedAt >= trackingWindowMs)) {
        trackingAttempts.delete(ip)
      }
    }
  }

  const parsed = trackingSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Enter a valid order number and email address' })
    return
  }

  const { data, error } = await getSupabaseAdmin()
    .from('orders')
    .select(`
      order_number, status, payment_method, payment_status, currency, grand_total,
      placed_at, updated_at,
      items:order_items(product_name, variant_name, quantity)
    `)
    .eq('order_number', parsed.data.orderNumber)
    .eq('customer_email', parsed.data.email)
    .maybeSingle()

  if (error) {
    console.error('Guest order tracking failed', error)
    response.status(503).json({ error: 'Order tracking is temporarily unavailable' })
    return
  }

  if (!data) {
    response.status(404).json({
      error: 'No order matched those details. Check the order number and checkout email.',
    })
    return
  }

  response.json({
    order: {
      orderNumber: data.order_number,
      status: data.status,
      paymentMethod: data.payment_method,
      paymentStatus: data.payment_status,
      currency: data.currency,
      grandTotal: Number(data.grand_total),
      placedAt: data.placed_at,
      updatedAt: data.updated_at,
      items: data.items.map((item) => ({
        productName: item.product_name,
        variantName: item.variant_name,
        quantity: item.quantity,
      })),
    },
  })
})
