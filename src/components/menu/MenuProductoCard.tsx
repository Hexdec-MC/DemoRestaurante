import { Minus, Plus, Utensils } from 'lucide-react'
import type { ItemCarrito, Producto } from '../../types/database'

export interface ProductoMenu extends Producto {
  descripcion?: string | null
}

interface Props {
  producto: ProductoMenu
  enCarrito?: ItemCarrito
  onAgregar: (p: ProductoMenu) => void
  onQuitar: (id: string) => void
  onVerDetalle: () => void
}

export default function MenuProductoCard({
  producto,
  enCarrito,
  onAgregar,
  onQuitar,
  onVerDetalle
}: Props) {
  return (
    <article
      onDoubleClick={onVerDetalle}
      className={`relative bg-[#141418] border rounded-2xl p-3 flex flex-col justify-between transition select-none cursor-pointer ${
        enCarrito ? 'border-amber-500/70' : 'border-zinc-800/90 hover:border-zinc-700'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onVerDetalle()
        }}
        aria-label={`Ver descripción de ${producto.nombre}`}
        className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/75 border border-zinc-700 text-zinc-200 hover:text-amber-400 hover:border-amber-400 text-xs font-black flex items-center justify-center"
      >
        i
      </button>

      <div className="space-y-2.5">
        {producto.imagen_url ? (
          <img
            src={producto.imagen_url}
            alt={producto.nombre}
            className="w-full h-32 sm:h-36 rounded-xl object-cover"
          />
        ) : (
          <div className="w-full h-32 sm:h-36 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600">
            <Utensils className="w-7 h-7" />
          </div>
        )}

        <h3 className="font-bold text-sm text-white leading-snug line-clamp-2 pr-6">
          {producto.nombre}
        </h3>
      </div>

      <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-1.5">
        <span className="text-amber-400 font-extrabold text-sm sm:text-base">
          S/ {Number(producto.precio).toFixed(2)}
        </span>

        {enCarrito ? (
          <div
            onDoubleClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 bg-zinc-900 border border-zinc-700 rounded-lg p-0.5"
          >
            <button
              type="button"
              onClick={() => onQuitar(producto.id)}
              className="p-1 bg-zinc-800 rounded-md text-zinc-200 hover:bg-zinc-700"
              aria-label="Quitar uno"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-bold text-xs w-4 text-center text-white">{enCarrito.cantidad}</span>
            <button
              type="button"
              onClick={() => onAgregar(producto)}
              className="p-1 bg-amber-500 text-zinc-950 rounded-md hover:bg-amber-400"
              aria-label="Agregar uno"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={() => onAgregar(producto)}
            className="bg-amber-500 hover:bg-amber-400 text-zinc-950 w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold"
            aria-label={`Agregar ${producto.nombre}`}
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>
    </article>
  )
}