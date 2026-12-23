import { useEffect, useState } from 'react'

interface Props {
  whatsappActual: string | null
  metaActual: number
  onGuardar: (payload: { whatsapp_local: string | null; meta_diaria: number }) => Promise<{ error?: string }>
  onNotify: (text: string, type?: 'success' | 'error') => void
}

export default function AdminConfigLocalCard({ whatsappActual, metaActual, onGuardar, onNotify }: Props) {
  const [whatsapp, setWhatsapp] = useState(whatsappActual || '')
  const [meta, setMeta] = useState(String(metaActual ?? 500))
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    setWhatsapp(whatsappActual || '')
    setMeta(String(metaActual ?? 500))
  }, [whatsappActual, metaActual])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    const whatsappLimpio = whatsapp.replace(/\D/g, '')
    const metaNum = Math.max(0, Number(meta) || 0)
    const res = await onGuardar({ whatsapp_local: whatsappLimpio || null, meta_diaria: metaNum })
    setGuardando(false)
    if (res.error) return onNotify('No se pudo guardar: ' + res.error, 'error')
    onNotify('WhatsApp de pedidos y meta diaria actualizados.')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
    >
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          WhatsApp de pedidos (con código país)
        </label>
        <input
          type="text"
          placeholder="Ej: 51999999999"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Meta diaria de referencia (S/)
        </label>
        <input
          type="number"
          step="10"
          min="0"
          value={meta}
          onChange={(e) => setMeta(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold"
        />
      </div>

      <button
        type="submit"
        disabled={guardando}
        className="bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-xs"
      >
        {guardando ? 'Guardando...' : 'Guardar configuración'}
      </button>
    </form>
  )
}