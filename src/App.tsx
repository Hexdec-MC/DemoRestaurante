import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { TenantProvider, useTenant } from './context/TenantContext'
import MenuCliente from './pages/MenuCliente'
import CajaPOS from './pages/CajaPOS'
import AdminPanel from './pages/AdminPanel'
import CajaAcceso from './pages/CajaAcceso'

import { useState } from 'react'

export default function App() {
  return (
    <TenantProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MenuCliente />} />
          <Route path="/r/:slug" element={<MenuCliente />} />
          <Route path="/menu" element={<MenuCliente />} />
          <Route path="/app" element={<AppGate />} />
          <Route path="/admin" element={<Navigate to="/app" replace />} />
          <Route path="/caja" element={<CajaPOS />} />
          <Route path="*" element={<Navigate to="/" replace />} />
          <Route path="/caja/acceso" element={<CajaAcceso />} />
        </Routes>
      </BrowserRouter>
    </TenantProvider>
  )
}

function AppGate() {
  const { session, local, loading, entrarConGoogle, crearLocal, cerrarSesion } = useTenant()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-zinc-200 flex items-center justify-center text-sm">
        Cargando espacio...
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-zinc-100 flex items-center justify-center p-4">
        <div className="bg-[#141418] border border-zinc-800 rounded-2xl p-6 max-w-sm w-full space-y-4 text-center">
          <h1 className="text-xl font-black text-white">Acceso Gerencia</h1>
          <p className="text-xs text-zinc-400">Inicia sesión para administrar tu local, carta y cajas.</p>
          <button
            type="button"
            onClick={() => void entrarConGoogle()}
            className="w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold py-3 rounded-xl text-sm"
          >
            Continuar con Google
          </button>
        </div>
      </div>
    )
  }

  if (!local) {
    return <OnboardingLocal onCrear={crearLocal} onSalir={cerrarSesion} />
  }

  return <AdminPanel />
}

function OnboardingLocal({
  onCrear,
  onSalir
}: {
  onCrear: (nombre: string, slug: string, whatsapp?: string) => Promise<{ error?: string }>
  onSalir: () => Promise<void>
}) {
  const [nombre, setNombre] = useState('')
  const [slug, setSlug] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    const slugLimpio = (slug || nombre)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const res = await onCrear(nombre.trim(), slugLimpio, whatsapp.trim() || undefined)
    setGuardando(false)
    if (res.error) setError(res.error)
  }

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-zinc-100 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-[#141418] border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4"
      >
        <h1 className="text-xl font-black text-white">Crear tu local</h1>
        <input
          type="text"
          placeholder="Nombre del restaurante"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm"
          required
        />
        <input
          type="text"
          placeholder="Slug (ej: brasa-sur)"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm font-mono"
        />
        <input
          type="text"
          placeholder="WhatsApp (opcional, ej: 51999999999)"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={guardando}
          className="w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold py-3 rounded-xl text-sm"
        >
          {guardando ? 'Creando...' : 'Crear local'}
        </button>
        <button
          type="button"
          onClick={() => void onSalir()}
          className="w-full text-xs text-zinc-400 hover:text-white py-1"
        >
          Cerrar sesión
        </button>
      </form>
    </div>
  )
}
