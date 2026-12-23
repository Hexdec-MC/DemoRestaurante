import { Minus, Plus, Send, ShoppingCart, Trash2, X } from 'lucide-react'
import type { ItemCarrito } from '../../types/database'

interface Props {
  abierto: boolean
  etiquetaMesa: string
  carrito: ItemCarrito[]
  total: number
  enviando: boolean
  whatsappConfigurado: boolean
  onClose: () => void
  onSumar: (item: ItemCarrito) => void
  onRestar: (item: ItemCarrito) => void
  onEliminar: (item: ItemCarrito) => void
  onEnviar: () => void
}

export default function MenuCarritoDrawer({
  abierto,
  etiquetaMesa,
  carrito,
  total,
  enviando,
  whatsappConfigurado,
  onClose,
  onSumar,
  onRestar,
  onEliminar,
  onEnviar
}: Props) {
  if (!abierto) return null

  return (
    <div
      className="fixed inset-0 bg-black/75 z-50 flex justify-end items-end sm:items-stretch"
      onClick={onClose}
    >
      <aside
        className="w-full sm:max-w-md bg-[#121216] border-t sm:border-t-0 sm:border-l border-zinc-800 h-[85vh] sm:h-full rounded-t-3xl sm:rounded-none p-5 flex flex-col justify-between shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-extrabold text-white text-base">Tu Carrito</h3>
              <p className="text-[11px] text-zinc-400">{etiquetaMesa}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl bg-zinc-900 text-zinc-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {carrito.length === 0 ? (
            <div className="text-center py-16 text-zinc-500 text-sm">Tu carrito está vacío.</div>
          ) : (
            carrito.map((item) => (
              <div
                key={`${item.esCombo ? 'c' : 'p'}-${item.id}`}
                className="bg-[#18181E] border border-zinc-800 rounded-2xl p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm text-white truncate">{item.nombre}</p>
                  <p className="text-xs text-amber-400 font-semibold">
                    S/ {(item.precio * item.cantidad).toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => onRestar(item)} className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200">
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-white">{item.cantidad}</span>
                  <button type="button" onClick={() => onSumar(item)} className="p-1.5 rounded-lg bg-amber-500 text-zinc-950">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => onEliminar(item)} className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-zinc-800 pt-4 space-y-3">
          <div className="flex justify-between items-baseline">
            <span className="text-sm text-zinc-400">Subtotal</span>
            <span className="text-2xl font-black text-amber-400">S/ {total.toFixed(2)}</span>
          </div>
          {!whatsappConfigurado && (
            <p className="text-[11px] text-amber-300">
              El local aún no configuró su número de WhatsApp; el pedido se registrará igual en caja.
            </p>
          )}
          <button
            type="button"
            disabled={enviando || carrito.length === 0}
            onClick={onEnviar}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {enviando ? 'Enviando pedido...' : 'Confirmar y enviar por WhatsApp'}
          </button>
        </div>
      </aside>
    </div>
  )
}