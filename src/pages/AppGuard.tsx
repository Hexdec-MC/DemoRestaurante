import { useState } from 'react'
import { Store, LogIn } from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import AdminPanel from './AdminPanel'

export default function AppGuard() {
  const { session, local, loading, entrarConGoogle, crearLocal, cerrarSesion } = useTenant()
  const [nombre, setNombre] = useState('')
  const [slug, setSlug] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (loading) {
    return <div className="min-h-screen bg-[#0B0B0D] text-zinc-300 flex items-center justify-center text-sm">Cargando espacio...</div>
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-white flex items-center justify-center p-4">
        <div className="bg-[#141418] border border-zinc-800 rounded-3xl p-8 max-w-sm w-full space-y-5 text-center">
          <Store className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-xl font-black">Panel SaaS de Restaurantes</h1>
          <p className="text-xs text-zinc-400">Inicia sesión con Google para crear o administrar tu local.</p>
          <button
            type="button"
            onClick={entrarConGoogle}
            className="w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold py-3 rounded-xl text-sm flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" /> Continuar con Google
          </button>
        </div>
      </div>
    )
  }

  if (!local) {
    const onSubmit = async (e: React.FormEvent) => {
      e.preventDefault()
      setGuardando(true)
      setError('')
      const res = await crearLocal(nombre, slug, whatsapp)
      setGuardando(false)
      if (res.error) setError(res.error)
    }

    return (
      <div className="min-h-screen bg-[#0B0B0D] text-white flex items-center justify-center p-4">
        <form onSubmit={onSubmit} className="bg-[#141418] border border-zinc-800 rounded-3xl p-7 max-w-md w-full space-y-4">
          <h1 className="text-xl font-black">Crea tu Local</h1>
          <p className="text-xs text-zinc-400">Tendrás tu propio menú QR, mesas, combos y turnos aislados.</p>
          <input
            type="text"
            placeholder="Nombre (ej: Pollería El Fogón)"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value)
              if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
            }}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm"
            required
          />
          <input
            type="text"
            placeholder="Slug URL (ej: el-fogon)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm font-mono"
            required
          />
          <input
            type="text"
            placeholder="WhatsApp pedidos (ej: 51999999999)"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm"
          />
          {error && <p className="text-xs text-rose-400">{error}</p>}
          <button disabled={guardando} type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold py-3 rounded-xl text-sm">
            {guardando ? 'Creando...' : 'Crear mi espacio'}
          </button>
          <button type="button" onClick={cerrarSesion} className="w-full text-xs text-zinc-400 hover:text-white py-1">
            Cerrar sesión
          </button>
        </form>
      </div>
    )
  }

  return <AdminPanel />
}