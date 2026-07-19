import { z } from 'zod'

const runtimeSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174'),
})

const supabaseSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().startsWith('sb_publishable_'),
  SUPABASE_SECRET_KEY: z.string().startsWith('sb_secret_'),
})

export const env = runtimeSchema.parse(process.env)

export function getAllowedOrigins() {
  return env.CLIENT_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

export function getSupabaseEnvironment() {
  return supabaseSchema.parse(process.env)
}

export function isSupabaseConfigured() {
  return supabaseSchema.safeParse(process.env).success
}
