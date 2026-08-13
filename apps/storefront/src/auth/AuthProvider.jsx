import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './auth-context.js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.js'

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined

    const supabase = getSupabase()
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    loading,
    session,
    user: session?.user ?? null,
    async signIn(email, password) {
      return getSupabase().auth.signInWithPassword({ email, password })
    },
    async signUp(email, password, fullName) {
      return getSupabase().auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/account`,
        },
      })
    },
    async requestPasswordReset(email) {
      return getSupabase().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
    },
    async updatePassword(password) {
      return getSupabase().auth.updateUser({ password })
    },
    async signOut() {
      await getSupabase().auth.signOut()
    },
  }), [loading, session])

  return <AuthContext value={value}>{children}</AuthContext>
}
