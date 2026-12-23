import { useState } from 'react'
import { ReceiptText } from 'lucide-react'
import type { GastoCajaRow } from '../../types/database'

interface Props {
  gastos: GastoCajaRow[]
  procesando: boolean
  onRegistrar: (payload: {
    concepto: string
    monto: number
    tipo: 'gasto_menor' | 'compra_insumo' | 'retiro_caja'
  }) => Promise<void>
}

export default function CajaGastosPanel({ gastos, procesando, onRegistrar }: Props) {
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [tipo, setTipo] = useState<'gasto_menor' | 'compra_insumo' | 'retiro_caja'>('gasto_menor')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const val = Number(monto)
    if (!concepto.trim() || Number.isNaN(val) || val <= 0) return
    await onRegistrar({ concepto: concepto.trim(), monto: val, tipo })
    setConcepto('')
    setMonto('')
  }

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
      <div className="flex items-center gap-2">
        <ReceiptText className="w-5 h-5 text-amber-600" />
        <h2 className="font-bold text-slate-900 text-sm">Gastos / Salidas del Turno</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as any)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
        >
          <option value="gasto_menor">Gasto menor</option>
          <option value="compra_insumo">Compra insumo</option>
          <option value="retiro_caja">Retiro de caja</option>
        </select>
        <input
          type="text"
          placeholder="Concepto (ej: cremas, bolsas)"
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
          required
        />
        <input
          type="number"
          step="0.10"
          min="0.10"
          placeholder="Monto (S/)"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold"
          required
        />
        <button disabled={procesando} type="submit" className="w-full bg-slate-900 text-white font-bold py-2.5 rounded-xl text-xs">
          Registrar Salida
        </button>
      </form>

      <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
        {gastos.map((g) => (
          <div key={g.id} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex justify-between items-center">
            <div>
              <p className="font-bold text-slate-800">{g.concepto}</p>
              <p className="text-[11px] text-slate-500">{g.tipo}</p>
            </div>
            <span className="font-extrabold text-amber-700">-S/ {Number(g.monto).toFixed(2)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}