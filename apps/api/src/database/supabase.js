import { createClient } from '@supabase/supabase-js'
import { getSupabaseEnvironment } from '../config/env.js'

let adminClient

export function getSupabaseAdmin() {
  if (!adminClient) {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY } = getSupabaseEnvironment()

    adminClient = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  }

  return adminClient
}
