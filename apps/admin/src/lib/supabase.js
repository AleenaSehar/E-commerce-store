import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(
  supabaseUrl?.startsWith('https://') &&
    publishableKey?.startsWith('sb_publishable_'),
)

let supabaseClient

export function getSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase admin environment variables are not configured')
  }

  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, publishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  }

  return supabaseClient
}
