import { ChevronLeft, ChevronRight, Plus, Utensils, X } from 'lucide-react'
import type { ProductoMenu } from './MenuProductoCard'

interface Props {
  productos: ProductoMenu[]
  indice: number
  onChangeIndice: (next: number) => void
  onClose: () => void
  onAgregar: (p: ProductoMenu) => void
}

export default function MenuDetalleModal({
  productos,
  indice,
  onChangeIndice,
  onClose,
  onAgregar
}: Props) {
  const actual = productos[indice]
  if (!actual) return null

  const anterior = () => onChangeIndice((indice - 1 + productos.length) % productos.length)
  const siguiente = () => onChangeIndice((indice + 1) % productos.length)

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-xs z-40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-[#141418] border border-zinc-700 rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={anterior}
          aria-label="Plato anterior"
          className="hidden sm:flex absolute -left-14 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#18181E] border border-zinc-700 text-white hover:border-amber-400 items-center justify-center"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={siguiente}
          aria-label="Siguiente plato"
          className="hidden sm:flex absolute -right-14 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#18181E] border border-zinc-700 text-white hover:border-amber-400 items-center justify-center"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-400">
            {indice + 1} / {productos.length} • {actual.categoria}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {actual.imagen_url ? (
          <img src={actual.imagen_url} alt={actual.nombre} className="w-full h-56 rounded-2xl object-cover" />
        ) : (
          <div className="w-full h-56 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600">
            <Utensils className="w-10 h-10" />
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-xl font-black text-white">{actual.nombre}</h3>
            <span className="text-lg font-black text-amber-400 shrink-0">
              S/ {Number(actual.precio).toFixed(2)}
            </span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5 min-h-[72px]">
            {actual.descripcion ? (
              <p className="text-sm text-zinc-200 leading-relaxed">{actual.descripcion}</p>
            ) : (
              <p className="text-xs text-zinc-500 italic">Sin descripción registrada.</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex sm:hidden gap-2">
            <button type="button" onClick={anterior} className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={siguiente} className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAgregar(actual)}
            className="flex-1 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold py-3 rounded-xl text-sm flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Agregar al carrito
          </button>
        </div>
      </div>
    </div>
  )
}