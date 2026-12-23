import {
  Banknote, CheckCircle2, Clock, CreditCard, Minus, Plus, Receipt, Smartphone, Sparkles
} from 'lucide-react'
import type { Combo, Pedido, Producto } from '../../types/database'

export interface ItemCarritoCaja {
  id: string
  nombre: string
  precio: number
  cantidad: number
  esCombo?: boolean
}

interface Props {
  mesaSeleccionada: string
  pedidosMesa: Pedido[]
  totalMesa: number
  metodoPago: 'efectivo' | 'yape_plin' | 'tarjeta'
  onChangeMetodo: (m: 'efectivo' | 'yape_plin' | 'tarjeta') => void
  onCobrar: () => void
  productos: Producto[]
  combos: Combo[]
  carrito: ItemCarritoCaja[]
  onAgregarItem: (id: string, nombre: string, precio: number, esCombo?: boolean) => void
  onQuitarItem: (id: string, esCombo?: boolean) => void
  onEnviarExtra: () => void
  procesando: boolean
}

export default function CajaCuentaMesa({
  mesaSeleccionada,
  pedidosMesa,
  totalMesa,
  metodoPago,
  onChangeMetodo,
  onCobrar,
  productos,
  combos,
  carrito,
  onAgregarItem,
  onQuitarItem,
  onEnviarExtra,
  procesando
}: Props) {
  const totalExtra = carrito.reduce((acc, i) => acc + i.precio * i.cantidad, 0)

  return (
    <section className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="font-extrabold text-slate-900 text-base">Cuenta — Mesa {mesaSeleccionada}</h2>
          <p className="text-xs text-slate-500">{pedidosMesa.length} ticket(s) agrupados</p>
        </div>
        <p className="text-2xl font-black text-emerald-700">S/ {totalMesa.toFixed(2)}</p>
      </div>

      {pedidosMesa.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">No hay pedidos abiertos en esta mesa.</p>
      ) : (
        <div className="space-y-2.5">
          {pedidosMesa.map((ped) => (
            <div key={ped.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  {ped.estado === 'pendiente' ? (
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  {ped.origen === 'qr_cliente' || (ped.origen as string) === 'qr_mesa'
                    ? 'Pedido QR'
                    : 'Caja POS'}
                </span>
                <span className="font-extrabold text-slate-900">S/ {Number(ped.total).toFixed(2)}</span>
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                {(ped.items || []).map((it, i) => (
                  <span key={i}>{it.cantidad}x {it.nombre}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChangeMetodo('efectivo')}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              metodoPago === 'efectivo'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <Banknote className="w-4 h-4" /> Efectivo
          </button>
          <button
            type="button"
            onClick={() => onChangeMetodo('yape_plin')}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              metodoPago === 'yape_plin'
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4" /> Yape / Plin
          </button>
          <button
            type="button"
            onClick={() => onChangeMetodo('tarjeta')}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              metodoPago === 'tarjeta'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <CreditCard className="w-4 h-4" /> Tarjeta
          </button>
        </div>

        <button
          type="button"
          disabled={procesando || pedidosMesa.length === 0}
          onClick={onCobrar}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2"
        >
          <Receipt className="w-4 h-4" /> Cobrar Mesa {mesaSeleccionada}
        </button>
      </div>

      <div className="pt-4 border-t border-slate-100 space-y-3">
        <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
          Agregar Extra a Mesa {mesaSeleccionada}
        </h3>
        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
          {productos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onAgregarItem(p.id, p.nombre, Number(p.precio), false)}
              className="bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold"
            >
              + {p.nombre} (S/ {Number(p.precio).toFixed(2)})
            </button>
          ))}
          {combos.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onAgregarItem(c.id, c.nombre, Number(c.precio_combo), true)}
              className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" /> {c.nombre} (S/ {Number(c.precio_combo).toFixed(2)})
            </button>
          ))}
        </div>

        {carrito.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {carrito.map((it) => (
              <div key={`${it.esCombo ? 'c' : 'p'}-${it.id}`} className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">{it.nombre}</span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => onQuitarItem(it.id, Boolean(it.esCombo))} className="p-1 bg-white border rounded">
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-bold w-4 text-center">{it.cantidad}</span>
                  <button type="button" onClick={() => onAgregarItem(it.id, it.nombre, it.precio, Boolean(it.esCombo))} className="p-1 bg-blue-600 text-white rounded">
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={procesando}
              onClick={onEnviarExtra}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded-xl text-xs"
            >
              Enviar extra (S/ {totalExtra.toFixed(2)})
            </button>
          </div>
        )}
      </div>
    </section>
  )
}