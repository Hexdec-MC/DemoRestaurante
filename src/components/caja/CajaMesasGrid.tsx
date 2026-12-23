import type { Pedido } from '../../types/database'

interface Props {
  mesas: string[]
  mesaSeleccionada: string
  cuentasPorMesa: Map<string, Pedido[]>
  totalActivos: number
  onSelectMesa: (num: string) => void
}

export default function CajaMesasGrid({
  mesas,
  mesaSeleccionada,
  cuentasPorMesa,
  totalActivos,
  onSelectMesa
}: Props) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-slate-900 text-sm">Mesas del Salón</h2>
        <span className="text-xs text-slate-500">{totalActivos} orden(es) activas</span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 lg:grid-cols-10 gap-2">
        {mesas.map((num) => {
          const pedsMesa = cuentasPorMesa.get(`mesa-${num}`) || []
          const totalM = pedsMesa.reduce((acc, p) => acc + Number(p.total || 0), 0)
          const activa = mesaSeleccionada === num
          return (
            <button
              key={num}
              type="button"
              onClick={() => onSelectMesa(num)}
              className={`p-2.5 rounded-xl border text-left transition ${
                activa
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : pedsMesa.length > 0
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <p className="font-extrabold text-xs">Mesa {num}</p>
              <p className={`text-[11px] font-bold mt-0.5 ${activa ? 'text-blue-100' : 'text-slate-500'}`}>
                {pedsMesa.length > 0 ? `S/ ${totalM.toFixed(0)}` : 'Libre'}
              </p>
            </button>
          )
        })}
      </div>
    </section>
  )
}