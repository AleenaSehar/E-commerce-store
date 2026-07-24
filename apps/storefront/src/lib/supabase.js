import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(
  supabaseUrl?.startsWith('https://') &&
    publishableKey?.startsWith('sb_publishable_'),
)

let client

export function getSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Customer authentication is not configured')
  }

  client ??= createClient(supabaseUrl, publishableKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
    },
  })

  return client
}
