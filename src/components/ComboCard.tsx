import { Sparkles, Trash2, Check, Image as ImageIcon } from 'lucide-react'
import type { Combo, Producto } from '../types/database'

interface Props {
  combo: Combo
  productos: Producto[]
  variant?: 'admin' | 'cliente'
  onEliminar?: (id: string) => void
  onAplicar?: (combo: Combo) => void
  aplicado?: boolean
}

export default function ComboCard({
  combo, productos, variant = 'admin', onEliminar, onAplicar, aplicado = false
}: Props) {
  const detalleItems = (combo.items_combo || [])
    .map((item) => {
      const prod = productos.find((p) => p.id === item.producto_id)
      return prod
        ? { nombre: prod.nombre, cantidad: item.cantidad, precio: Number(prod.precio), imagen_url: prod.imagen_url }
        : null
    })
    .filter(Boolean) as { nombre: string; cantidad: number; precio: number; imagen_url?: string | null }[]

  const precioNormal = detalleItems.reduce((acc, i) => acc + i.precio * i.cantidad, 0)
  const ahorro = Math.max(0, precioNormal - Number(combo.precio_combo))

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xs">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 truncate">{combo.nombre}</h3>
              {ahorro > 0 && <span className="text-[11px] font-semibold text-emerald-700">Ahorra S/ {ahorro.toFixed(2)}</span>}
            </div>
          </div>
          {variant === 'admin' && onEliminar && (
            <button type="button" onClick={() => onEliminar(combo.id)} className="text-red-600 hover:bg-red-50 p-2 rounded-lg">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {detalleItems.map((item) => (
            <div key={item.nombre} className="flex items-center gap-1.5 text-xs bg-slate-50 text-slate-700 border border-slate-200 px-2 py-1 rounded-full">
              {item.imagen_url ? (
                <img src={item.imagen_url} alt={item.nombre} className="w-5 h-5 rounded-full object-cover" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{item.cantidad}x {item.nombre}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-end justify-between pt-2 border-t border-slate-100">
        <div>
          {precioNormal > Number(combo.precio_combo) && (
            <p className="text-[11px] text-slate-400 line-through">S/ {precioNormal.toFixed(2)}</p>
          )}
          <p className="text-base font-extrabold text-emerald-700">S/ {Number(combo.precio_combo).toFixed(2)}</p>
        </div>
        {variant === 'cliente' && onAplicar && (
          <button
            type="button"
            onClick={() => onAplicar(combo)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              aplicado ? 'bg-emerald-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {aplicado && <Check className="w-3.5 h-3.5" />}
            {aplicado ? 'En carrito' : 'Agregar combo'}
          </button>
        )}
      </div>
    </div>
  )
}