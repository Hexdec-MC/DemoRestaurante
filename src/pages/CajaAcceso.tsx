import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound, ShieldAlert, Store } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface CajeroRecord {
  id: string
  nombre_cajero: string
  usuario: string
  clave?: string | null
  activo: boolean
  local_id: string | null
  token_acceso?: string | null
  token_activo?: boolean | null
}

export default function CajaAcceso() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = (searchParams.get('t') || '').trim()

  const [cajeroToken, setCajeroToken] = useState<CajeroRecord | null>(null)
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [verificando, setVerificando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false

    async function validarToken() {
      setVerificando(true)
      setError(null)

      if (!token) {
        if (!cancelado) {
          setCajeroToken(null)
          setVerificando(false)
        }
        return
      }

      const { data, error: dbError } = await supabase
        .from('usuarios_caja')
        .select('id, nombre_cajero, usuario, clave, activo, local_id, token_acceso, token_activo')
        .eq('token_acceso', token)
        .maybeSingle()

      if (cancelado) return

      if (dbError || !data) {
        setCajeroToken(null)
        setError('El enlace de acceso no es válido o fue revocado.')
        setVerificando(false)
        return
      }

      const record = data as CajeroRecord
      if (!record.activo || record.token_activo === false) {
        setCajeroToken(null)
        setError('Este acceso de caja está desactivado.')
        setVerificando(false)
        return
      }

      setCajeroToken(record)
      setUsuario(record.usuario)
      setVerificando(false)
    }

    void validarToken()
    return () => {
      cancelado = true
    }
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setEnviando(true)

    try {
      let cajero: CajeroRecord | null = cajeroToken

      if (!cajero) {
        const userLimpio = usuario.trim().toLowerCase()
        const { data, error: dbError } = await supabase
          .from('usuarios_caja')
          .select('id, nombre_cajero, usuario, clave, activo, local_id, token_acceso, token_activo')
          .eq('usuario', userLimpio)
          .eq('activo', true)
          .maybeSingle()

        if (dbError || !data) {
          setError('Usuario no encontrado o inactivo.')
          return
        }
        cajero = data as CajeroRecord
      }

      if (cajero.clave && cajero.clave !== clave) {
        setError('Contraseña incorrecta.')
        return
      }

      sessionStorage.setItem(
        'caja_sesion',
        JSON.stringify({
          id: cajero.id,
          nombre: cajero.nombre_cajero,
          usuario: cajero.usuario,
          local_id: cajero.local_id ?? undefined
        })
      )

      navigate('/caja', { replace: true })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-zinc-100 flex items-center justify-center p-4">
      <div className="bg-[#141418] border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-white">Acceso a Caja POS</h1>
            <p className="text-xs text-zinc-400">
              {token ? 'Enlace privado detectado' : 'Ingresa tus credenciales de cajero'}
            </p>
          </div>
        </div>

        {verificando ? (
          <p className="text-sm text-zinc-400 py-6 text-center">Validando enlace...</p>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {cajeroToken && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5 text-xs text-emerald-200">
                Cajero: <strong>{cajeroToken.nombre_cajero}</strong> ({cajeroToken.usuario})
              </div>
            )}

            {!cajeroToken && (
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Usuario</label>
                <input
                  type="text"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  placeholder="ej: caja1"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Contraseña</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs text-red-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={enviando || (Boolean(token) && !cajeroToken)}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-extrabold py-3 rounded-xl text-sm"
            >
              {enviando ? 'Entrando...' : 'Entrar a Caja'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}