import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { TurnoConTotales } from './CajaResumenTurno'

interface Props {
  turno: TurnoConTotales
  procesando: boolean
  onClose: () => void
  onConfirmar: (efectivoReal: number, motivo: string) => Promise<void>
}

export default function CajaCierreModal({ turno, procesando, onClose, onConfirmar }: Props) {
  const [efectivoReal, setEfectivoReal] = useState('')
  const [motivo, setMotivo] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const real = Number(efectivoReal)
    if (Number.isNaN(real) || real < 0) return
    await onConfirmar(real, motivo.trim())
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center gap-2 text-amber-700">
          <AlertTriangle className="w-5 h-5" />
          <h3 className="font-extrabold text-slate-900 text-base">Cerrar Turno de Caja</h3>
        </div>
        <p className="text-xs text-slate-600">
          Efectivo esperado en sistema: <strong>S/ {Number(turno.efectivo_sistema || 0).toFixed(2)}</strong>
        </p>
        <input
          type="number"
          step="0.10"
          min="0"
          placeholder="Efectivo contado en caja (S/)"
          value={efectivoReal}
          onChange={(e) => setEfectivoReal(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-base font-extrabold"
          required
        />
        <input
          type="text"
          placeholder="Motivo si hay sobrante o faltante"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
        />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 bg-slate-100 text-slate-700 font-bold py-2.5 rounded-xl text-xs">
            Cancelar
          </button>
          <button disabled={procesando} type="submit" className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-extrabold py-2.5 rounded-xl text-xs">
            Confirmar Cierre
          </button>
        </div>
      </form>
    </div>
  )
}