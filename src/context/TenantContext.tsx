import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export interface LocalTenant {
  id: string
  nombre: string
  slug: string
  whatsapp_local: string | null
  meta_diaria: number
  owner_id: string
}

interface TenantContextValue {
  session: Session | null
  local: LocalTenant | null
  loading: boolean
  entrarConGoogle: () => Promise<void>
  cerrarSesion: () => Promise<void>
  crearLocal: (nombre: string, slug: string, whatsapp?: string) => Promise<{ error?: string }>
  refrescarLocal: () => Promise<void>
  actualizarConfigLocal: (payload: {
    nombre?: string
    whatsapp_local?: string | null
    meta_diaria?: number
  }) => Promise<{ error?: string }>
}

const TenantContext = createContext<TenantContextValue | null>(null)

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [local, setLocal] = useState<LocalTenant | null>(null)
  const [loading, setLoading] = useState(true)

  async function cargarLocalDeUsuario(userId: string) {
    const { data: membresia } = await supabase
      .from('miembros_local')
      .select('local_id')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle()

    if (!membresia?.local_id) {
      setLocal(null)
      return
    }

    const { data: tenant } = await supabase
      .from('locales')
      .select('*')
      .eq('id', membresia.local_id)
      .single()

    setLocal((tenant as LocalTenant) || null)
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      setSession(s)
      if (s?.user) await cargarLocalDeUsuario(s.user.id)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_evt, s) => {
      setSession(s)
      if (s?.user) {
        setLoading(true)
        await cargarLocalDeUsuario(s.user.id)
        setLoading(false)
      } else {
        setLocal(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const entrarConGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/app` }
    })
  }

  const cerrarSesion = async () => {
    await supabase.auth.signOut()
    setLocal(null)
  }

  const crearLocal = async (nombre: string, slug: string, whatsapp?: string) => {
    const { data, error } = await supabase.rpc('crear_local_onboarding', {
      p_nombre: nombre,
      p_slug: slug,
      p_whatsapp: whatsapp || null
    })
    if (error) return { error: error.message }
    setLocal(data as LocalTenant)
    return {}
  }

  const refrescarLocal = async () => {
    if (session?.user) await cargarLocalDeUsuario(session.user.id)
  }

  const actualizarConfigLocal = async (payload: {
    nombre?: string
    whatsapp_local?: string | null
    meta_diaria?: number
  }) => {
    if (!local) return { error: 'No hay local activo' }
    const { data, error } = await supabase
      .from('locales')
      .update({
        ...(payload.nombre !== undefined ? { nombre: payload.nombre.trim() } : {}),
        ...(payload.whatsapp_local !== undefined
          ? { whatsapp_local: payload.whatsapp_local?.trim() || null }
          : {}),
        ...(payload.meta_diaria !== undefined
          ? { meta_diaria: Math.max(0, Number(payload.meta_diaria) || 0) }
          : {})
      })
      .eq('id', local.id)
      .select()
      .single()

    if (error) return { error: error.message }
    setLocal(data as LocalTenant)
    return {}
  }

  return (
    <TenantContext.Provider
      value={{
        session,
        local,
        loading,
        entrarConGoogle,
        cerrarSesion,
        crearLocal,
        refrescarLocal,
        actualizarConfigLocal
      }}
    >
      {children}
    </TenantContext.Provider>
  )
}

export function useTenant() {
  const ctx = useContext(TenantContext)
  if (!ctx) throw new Error('useTenant debe usarse dentro de TenantProvider')
  return ctx
}