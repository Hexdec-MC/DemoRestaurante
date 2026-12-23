import type { TurnoCaja } from '../../types/database'

export type TurnoConTotales = TurnoCaja & {
  total_ventas?: number | null
  total_gastos?: number | null
  total_yape_plin?: number | null
}

interface Props {
  turno: TurnoConTotales
  totalVentas?: number
  totalGastos?: number
}

export default function CajaResumenTurno({ turno, totalVentas, totalGastos }: Props) {
  const ventasMostrar = totalVentas ?? Number(turno.total_ventas || 0)
  const gastosMostrar = totalGastos ?? Number(turno.total_gastos || 0)

  return (
    <section className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <p className="text-xs text-slate-500">Monto Inicial</p>
        <p className="text-xl font-black text-slate-900 mt-1">
          S/ {Number(turno.monto_inicial || 0).toFixed(2)}
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <p className="text-xs text-slate-500">Ventas del Turno</p>
        <p className="text-xl font-black text-emerald-700 mt-1">
          S/ {ventasMostrar.toFixed(2)}
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <p className="text-xs text-slate-500">Gastos / Retiros</p>
        <p className="text-xl font-black text-amber-700 mt-1">
          S/ {gastosMostrar.toFixed(2)}
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <p className="text-xs text-slate-500">Efectivo Esperado</p>
        <p className="text-xl font-black text-blue-700 mt-1">
          S/ {Number(turno.efectivo_sistema || 0).toFixed(2)}
        </p>
      </div>
    </section>
  )
}