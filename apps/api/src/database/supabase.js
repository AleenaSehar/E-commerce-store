import { createClient } from '@supabase/supabase-js'
import { getSupabaseEnvironment } from '../config/env.js'

let adminClient
let publicClient

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
}

export function getSupabaseAdmin() {
  if (!adminClient) {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY } = getSupabaseEnvironment()

    adminClient = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, clientOptions)
  }

  return adminClient
}

export function getSupabasePublic() {
  if (!publicClient) {
    const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = getSupabaseEnvironment()

    publicClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, clientOptions)
  }

  return publicClient
}
