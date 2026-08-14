import { useEffect, useMemo, useRef, useState } from 'react'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.js'
import { AuthContext } from './auth-context.js'

const staffRoles = new Set(['inventory_staff', 'manager', 'admin'])

const initialState = isSupabaseConfigured
  ? { status: 'loading', session: null, user: null, profile: null, error: null }
  : {
      status: 'configuration-required',
      session: null,
      user: null,
      profile: null,
      error: null,
    }

export default function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(initialState)
  const requestVersion = useRef(0)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return undefined
    }

    const supabase = getSupabase()
    let active = true

    async function resolveSession(session) {
      const version = ++requestVersion.current

      if (!session) {
        if (active) {
          setAuthState({
            status: 'unauthenticated',
            session: null,
            user: null,
            profile: null,
            error: null,
          })
        }
        return
      }

      setAuthState((current) => ({ ...current, status: 'loading', error: null }))

      const { data: userData, error: userError } = await supabase.auth.getUser(
        session.access_token,
      )

      if (userError) {
        if (active && version === requestVersion.current) {
          setAuthState({
            status: 'error',
            session: null,
            user: null,
            profile: null,
            error: 'Your session could not be verified. Please sign in again.',
          })
        }
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, role, staff_access_enabled')
        .eq('id', userData.user.id)
        .single()

      if (!active || version !== requestVersion.current) {
        return
      }

      if (profileError) {
        setAuthState({
          status: 'error',
          session,
          user: userData.user,
          profile: null,
          error: 'Your staff profile could not be loaded.',
        })
        return
      }

      setAuthState({
        status: 'authenticated',
        session,
        user: userData.user,
        profile,
        error: null,
      })
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void resolveSession(session)
      }, 0)
    })

    return () => {
      active = false
      requestVersion.current += 1
      subscription.unsubscribe()
    }
  }, [])

  async function signIn(email, password) {
    const supabase = getSupabase()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      return { error: 'The email or password is incorrect.' }
    }

    return { error: null }
  }

  async function signOut() {
    const supabase = getSupabase()
    await supabase.auth.signOut()
  }

  const value = useMemo(
    () => ({
      ...authState,
      hasAdminAccess: staffRoles.has(authState.profile?.role) && authState.profile?.staff_access_enabled,
      signIn,
      signOut,
    }),
    [authState],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
