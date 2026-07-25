import { Router } from 'express'
import { z } from 'zod'
import { getSupabaseAdmin } from '../database/supabase.js'
import { resolveOptionalUser } from '../middleware/auth.js'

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
      grandTotal: Number(order.grand_total),
      currency: 'USD',
      status: 'pending',
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
    },
  })
})
