import { Sparkles } from 'lucide-react'
import type { Combo, ItemCarrito, Producto } from '../../types/database'

interface Props {
  combos: (Combo & { imagen_url?: string | null })[]
  productos: Producto[]
  carrito: ItemCarrito[]
  onAgregarCombo: (combo: Combo) => void
}

export default function MenuCombosSection({ combos, productos, carrito, onAgregarCombo }: Props) {
  if (combos.length === 0) return null

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-extrabold text-white text-sm sm:text-base">Combos Recomendados</h2>
        <span className="text-[11px] text-amber-400 font-semibold">• Ahorro directo</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {combos.map((c) => {
          const items = c.items_combo || []
          const precioNormal = items.reduce((acc, it) => {
            const p = productos.find((pr) => pr.id === it.producto_id)
            return acc + (p ? Number(p.precio) * it.cantidad : 0)
          }, 0)
          const ahorro = Math.max(0, precioNormal - Number(c.precio_combo))
          const aplicado = carrito.some((i) => i.id === c.id && i.esCombo)

          return (
            <div
              key={c.id}
              className={`rounded-2xl p-3.5 sm:p-4 flex items-center gap-4 border transition ${
                aplicado
                  ? 'bg-[#1D160D] border-amber-400'
                  : 'bg-[#141418] border-amber-500/30 hover:border-amber-400/70'
              }`}
            >
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-gradient-to-b from-zinc-900 to-[#0D0D10] border border-zinc-800/90 flex items-center justify-center shrink-0 p-2">
                {c.imagen_url ? (
                  <img
                    src={c.imagen_url}
                    alt={c.nombre}
                    className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]"
                  />
                ) : (
                  <Sparkles className="w-8 h-8 text-amber-400/80" />
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-black text-white text-sm sm:text-base leading-tight truncate">
                      {c.nombre}
                    </h3>
                    {ahorro > 0 && (
                      <span className="text-[11px] font-bold text-emerald-400">
                        Ahorra S/ {ahorro.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="inline-block bg-amber-400 text-zinc-950 font-black text-sm sm:text-base px-2.5 py-1 rounded-lg shadow-sm">
                      S/ {Number(c.precio_combo).toFixed(2)}
                    </span>
                    {precioNormal > Number(c.precio_combo) && (
                      <span className="block text-[10px] text-zinc-500 line-through mt-0.5">
                        S/ {precioNormal.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {items.map((it, idx) => {
                    const p = productos.find((pr) => pr.id === it.producto_id)
                    return (
                      <span
                        key={`${it.producto_id}-${idx}`}
                        className="text-[11px] bg-zinc-900/90 border border-zinc-800 text-zinc-200 px-2 py-0.5 rounded-full"
                      >
                        {it.cantidad}x {p?.nombre || 'Producto'}
                      </span>
                    )
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onAgregarCombo(c)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                      aplicado
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                    }`}
                  >
                    {aplicado ? 'Agregado (+1)' : 'Agregar combo'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}