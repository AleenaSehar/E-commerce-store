import { getSupabaseAdmin } from '../database/supabase.js'

export const staffRoles = ['inventory_staff', 'manager', 'admin']

export function getBearerToken(authorizationHeader) {
  if (!authorizationHeader) {
    return null
  }

  const [scheme, token] = authorizationHeader.trim().split(/\s+/)

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null
  }

  return token
}

export async function resolveOptionalUser(request, response, next) {
  const token = getBearerToken(request.get('authorization'))

  if (!token) {
    request.auth = null
    next()
    return
  }

  const {
    data: { user },
    error,
  } = await getSupabaseAdmin().auth.getUser(token)

  if (error || !user) {
    response.status(401).json({ error: 'The authentication token is invalid or expired' })
    return
  }

  request.auth = { token, user }
  next()
}

export async function authenticateUser(request, response, next) {
  const token = getBearerToken(request.get('authorization'))

  if (!token) {
    response.status(401).json({ error: 'A valid bearer token is required' })
    return
  }

  const supabase = getSupabaseAdmin()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(token)

  if (userError || !user) {
    response.status(401).json({ error: 'The authentication token is invalid or expired' })
    return
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role, staff_access_enabled')
    .eq('id', user.id)
    .single()

  if (profileError || !profile) {
    response.status(403).json({ error: 'A user profile is required for this operation' })
    return
  }

  request.auth = { token, user, profile }
  next()
}

export function requireRole(...allowedRoles) {
  const allowedRoleSet = new Set(allowedRoles)

  return function authorizeRole(request, response, next) {
    if (!request.auth || !allowedRoleSet.has(request.auth.profile.role)) {
      response.status(403).json({ error: 'You do not have permission for this operation' })
      return
    }

    next()
  }
}

export const requireStaffRole = requireRole(...staffRoles)
export const requireAdminRole = requireRole('admin')

export function requireActiveStaff(request, response, next) {
  if (staffRoles.includes(request.auth?.profile.role) && !request.auth.profile.staff_access_enabled) {
    response.status(403).json({ error: 'Your staff access has been suspended' })
    return
  }

  next()
}
