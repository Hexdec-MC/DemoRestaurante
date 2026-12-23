import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Copy, History, Link2, RefreshCw, Users, Wallet, XCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import type { UsuarioCaja } from '../../types/database'

export interface CajeroConToken extends UsuarioCaja {
  token_acceso?: string
  token_activo?: boolean
}

export interface RetiroGerenciaRow {
  id: string
  turno_origen_id: string | null
  momento: 'en_turno' | 'post_cierre'
  tipo: 'retiro_gerencia' | 'retiro_dueno' | 'deposito_banco'
  monto: number
  motivo: string
  registrado_por: string
  created_at: string
}

export interface AuditoriaRow {
  id: string
  accion: string
  motivo: string | null
  actor: string | null
  detalle: Record<string, any>
  created_at: string
}

interface Props {
  localId: string
  cajeros: CajeroConToken[]
  turnos: any[]
  retiros: RetiroGerenciaRow[]
  auditoria: AuditoriaRow[]
  onRefresh: () => void
  onNotify: (text: string, type?: 'success' | 'error') => void
}

function getEfectivoTurno(turno: any): number {
  if (!turno) return 0
  if (turno.estado === 'abierto') {
    return Number(turno.efectivo_sistema ?? turno.efectivo_calculado ?? turno.monto_inicial ?? 0)
  }
  return Number(turno.efectivo_calculado ?? turno.efectivo_declarado ?? turno.efectivo_sistema ?? 0)
}

export default function AdminCajerosTab({
  localId,
  cajeros,
  turnos,
  retiros,
  auditoria,
  onRefresh,
  onNotify
}: Props) {
  const [nuevoCajero, setNuevoCajero] = useState({ nombre_cajero: '', usuario: '', clave: '' })
  const [turnoRetiroId, setTurnoRetiroId] = useState<string>('')
  const [tipoRetiro, setTipoRetiro] = useState<'retiro_gerencia' | 'retiro_dueno' | 'deposito_banco'>('retiro_gerencia')
  const [montoRetiro, setMontoRetiro] = useState('')
  const [motivoRetiro, setMotivoRetiro] = useState('')
  const [registrandoRetiro, setRegistrandoRetiro] = useState(false)

  const turnoAbierto = useMemo(
    () => turnos.find((t) => t.estado === 'abierto') ?? null,
    [turnos]
  )

  useEffect(() => {
    if (turnoAbierto) {
      setTurnoRetiroId(turnoAbierto.id)
      return
    }
    if (turnos.length > 0 && !turnos.some((t) => t.id === turnoRetiroId)) {
      setTurnoRetiroId(turnos[0].id)
    }
  }, [turnos, turnoAbierto, turnoRetiroId])

  const turnoSeleccionado = useMemo(
    () => turnos.find((t) => t.id === (turnoRetiroId || turnoAbierto?.id || turnos[0]?.id)) ?? null,
    [turnos, turnoRetiroId, turnoAbierto?.id]
  )

  const efectivoDisponibleSeleccionado = getEfectivoTurno(turnoSeleccionado)
  const puedeRetirarTurnoSeleccionado =
    Boolean(turnoSeleccionado) &&
    turnoSeleccionado.estado === 'abierto' &&
    efectivoDisponibleSeleccionado > 0

  const enlaceCaja = (c: CajeroConToken) => `${window.location.origin}/caja/acceso?t=${c.token_acceso || ''}`

  const crearCajero = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.from('usuarios_caja').insert({
      local_id: localId,
      nombre_cajero: nuevoCajero.nombre_cajero.trim(),
      usuario: nuevoCajero.usuario.trim().toLowerCase(),
      clave: nuevoCajero.clave,
      activo: true
    })
    if (error) return onNotify('Error al crear cajero: ' + error.message, 'error')
    setNuevoCajero({ nombre_cajero: '', usuario: '', clave: '' })
    onNotify('Usuario de caja creado con enlace privado.')
    onRefresh()
  }

  const regenerarEnlace = async (cajero: CajeroConToken) => {
    const nuevoToken =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`
    const { error } = await supabase
      .from('usuarios_caja')
      .update({ token_acceso: nuevoToken, token_activo: true })
      .eq('id', cajero.id)
    if (error) return onNotify('No se pudo regenerar el enlace.', 'error')
    onNotify(`Enlace anterior revocado. Nuevo enlace listo para ${cajero.nombre_cajero}.`)
    onRefresh()
  }

  const ajustarMontoInicial = async (turnoId: string, nuevoMonto: number) => {
    const turnoActual = turnos.find((t) => t.id === turnoId)
    const diferencia = nuevoMonto - Number(turnoActual?.monto_inicial ?? 0)
    const nuevoEfectivo = Math.max(0, Number(turnoActual?.efectivo_sistema ?? 0) + diferencia)

    const { error } = await supabase
      .from('turnos_caja')
      .update({
        monto_inicial: nuevoMonto,
        efectivo_sistema: nuevoEfectivo,
        efectivo_calculado: nuevoEfectivo,
        monto_inicial_bloqueado: true,
        monto_inicial_editado_por: 'Gerente'
      })
      .eq('id', turnoId)
    if (error) return onNotify('No se pudo ajustar el inicial: ' + error.message, 'error')

    await supabase.from('auditoria_caja').insert({
      local_id: localId,
      turno_id: turnoId,
      accion: 'ajuste_inicial',
      actor: 'Gerente',
      detalle: { nuevo_monto_inicial: nuevoMonto, nuevo_efectivo_sistema: nuevoEfectivo }
    })
    onNotify('Monto inicial ajustado por gerencia.')
    onRefresh()
  }

  const registrarRetiro = async (e: React.FormEvent) => {
    e.preventDefault()
    const monto = Number(montoRetiro)
    if (!turnoSeleccionado || Number.isNaN(monto) || monto <= 0 || !motivoRetiro.trim()) {
      return onNotify('Selecciona turno, monto y motivo.', 'error')
    }

    if (turnoSeleccionado.estado !== 'abierto') {
      return onNotify('No se pueden registrar retiros sobre un turno cerrado.', 'error')
    }

    const disponible = getEfectivoTurno(turnoSeleccionado)
    if (monto > disponible) {
      return onNotify(
        `El retiro (S/ ${monto.toFixed(2)}) supera el efectivo disponible del turno (S/ ${disponible.toFixed(2)}).`,
        'error'
      )
    }

    setRegistrandoRetiro(true)
    try {
      const { error } = await supabase.from('retiros_gerencia').insert({
        local_id: localId,
        turno_origen_id: turnoSeleccionado.id,
        momento: 'en_turno',
        tipo: tipoRetiro,
        monto,
        motivo: motivoRetiro.trim(),
        registrado_por: 'Gerente'
      })
      if (error) return onNotify('Error al registrar retiro: ' + error.message, 'error')

      await supabase.from('gastos_caja').insert({
        local_id: localId,
        turno_id: turnoSeleccionado.id,
        concepto: `[Gerencia] ${motivoRetiro.trim()}`,
        monto,
        tipo: tipoRetiro,
        registrado_por: 'Gerente'
      })

      const nuevoEfectivo = Math.max(0, disponible - monto)
      const { error: turnoError } = await supabase
        .from('turnos_caja')
        .update({
          efectivo_sistema: nuevoEfectivo,
          efectivo_calculado: nuevoEfectivo
        })
        .eq('id', turnoSeleccionado.id)

      if (turnoError) {
        return onNotify('Retiro guardado, pero falló actualizar el turno: ' + turnoError.message, 'error')
      }

      await supabase.from('auditoria_caja').insert({
        local_id: localId,
        turno_id: turnoSeleccionado.id,
        accion: tipoRetiro,
        motivo: motivoRetiro.trim(),
        actor: 'Gerente',
        detalle: { monto, tipo: tipoRetiro, momento: 'en_turno', saldo_restante: nuevoEfectivo }
      })

      setMontoRetiro('')
      setMotivoRetiro('')
      onNotify('Retiro en turno registrado y descontado del efectivo.')
      onRefresh()
    } finally {
      setRegistrandoRetiro(false)
    }
  }

  return (
    <div className="space-y-6">
      {turnoAbierto && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-bold text-amber-950">Turno abierto actual</p>
            <p className="text-amber-800">
              Inicial: <strong>S/ {Number(turnoAbierto.monto_inicial || 0).toFixed(2)}</strong> • Efectivo sistema:{' '}
              <strong>S/ {getEfectivoTurno(turnoAbierto).toFixed(2)}</strong> • Digital:{' '}
              <strong>S/ {Number(turnoAbierto.total_yape_plin || 0).toFixed(2)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const val = prompt('Nuevo monto inicial (S/):', String(turnoAbierto.monto_inicial ?? 0))
              if (val === null) return
              const num = Number(val)
              if (Number.isNaN(num) || num < 0) return onNotify('Monto inválido.', 'error')
              void ajustarMontoInicial(turnoAbierto.id, num)
            }}
            className="bg-amber-600 text-white px-3.5 py-2 rounded-xl font-bold"
          >
            Ajustar inicial (Gerente)
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">Cajas y Enlaces Privados</h2>
          </div>
          {cajeros.map((c) => {
            const url = enlaceCaja(c)
            const ok = Boolean(c.token_acceso)
            const wa = `https://wa.me/?text=${encodeURIComponent(
              `Caja (${c.nombre_cajero}): ${url}\nUsuario: ${c.usuario}`
            )}`
            return (
              <div key={c.id} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">{c.nombre_cajero}</p>
                    <p className="text-xs text-slate-500 font-mono">Usuario: {c.usuario}</p>
                    <p className="text-[11px] text-slate-400 font-mono truncate">{ok ? url : 'Sin token'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await supabase.from('usuarios_caja').update({ activo: !c.activo }).eq('id', c.id)
                      onNotify('Estado actualizado.')
                      onRefresh()
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 ${
                      c.activo
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {c.activo ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {c.activo ? 'Activo' : 'Inactivo'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!ok}
                    onClick={() => {
                      navigator.clipboard.writeText(url)
                      onNotify('Enlace copiado.')
                    }}
                    className="text-xs bg-white border border-slate-300 disabled:opacity-50 text-slate-800 px-3 py-1.5 rounded-lg flex items-center gap-1 font-medium"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copiar enlace
                  </button>
                  {ok && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 font-semibold"
                    >
                      <Link2 className="w-3.5 h-3.5" /> Enviar por WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void regenerarEnlace(c)}
                    className="text-xs bg-amber-50 border border-amber-300 text-amber-800 px-3 py-1.5 rounded-lg flex items-center gap-1 font-semibold hover:bg-amber-100"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Revocar / Nuevo enlace
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="space-y-6">
          <form onSubmit={crearCajero} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
            <h2 className="font-bold text-slate-900">Crear Usuario de Caja</h2>
            <input
              type="text"
              placeholder="Nombre"
              value={nuevoCajero.nombre_cajero}
              onChange={(e) => setNuevoCajero({ ...nuevoCajero, nombre_cajero: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              placeholder="Usuario (ej: caja1)"
              value={nuevoCajero.usuario}
              onChange={(e) => setNuevoCajero({ ...nuevoCajero, usuario: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              required
            />
            <input
              type="password"
              placeholder="Contraseña"
              value={nuevoCajero.clave}
              onChange={(e) => setNuevoCajero({ ...nuevoCajero, clave: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              required
            />
            <button type="submit" className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl text-sm">
              Crear Cajero
            </button>
          </form>

          <form onSubmit={registrarRetiro} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-700" />
                <h2 className="font-bold text-slate-900 text-sm">Retiro de Gerencia</h2>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                Disp: S/ {efectivoDisponibleSeleccionado.toFixed(2)}
              </span>
            </div>

            <select
              value={turnoSeleccionado?.id || ''}
              onChange={(e) => setTurnoRetiroId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
            >
              {turnos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.estado === 'abierto' ? 'ABIERTO' : 'CERRADO'} —{' '}
                  {t.estado === 'abierto' ? 'Efectivo' : 'Cierre'}: S/{' '}
                  {getEfectivoTurno(t).toFixed(2)}
                </option>
              ))}
            </select>

            {turnoSeleccionado && turnoSeleccionado.estado !== 'abierto' && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Este turno está cerrado. Selecciona un turno abierto para retirar efectivo.
              </p>
            )}

            <select
              value={tipoRetiro}
              onChange={(e) => setTipoRetiro(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
            >
              <option value="retiro_gerencia">Compra grande / Retiro gerencia</option>
              <option value="retiro_dueno">Retiro dueño</option>
              <option value="deposito_banco">Depósito banco</option>
            </select>
            <input
              type="number"
              step="0.10"
              min="0.10"
              max={efectivoDisponibleSeleccionado > 0 ? efectivoDisponibleSeleccionado : undefined}
              placeholder="Monto (S/)"
              value={montoRetiro}
              onChange={(e) => setMontoRetiro(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold"
              required
            />
            <input
              type="text"
              placeholder="Motivo"
              value={motivoRetiro}
              onChange={(e) => setMotivoRetiro(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
              required
            />
            <button
              type="submit"
              disabled={registrandoRetiro || !puedeRetirarTurnoSeleccionado}
              className="w-full bg-slate-900 disabled:opacity-45 text-white font-bold py-2.5 rounded-xl text-xs"
            >
              {registrandoRetiro ? 'Registrando...' : 'Registrar Retiro'}
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900 text-sm">Retiros de Gerencia</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
            {retiros.map((r) => (
              <div key={r.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between items-center gap-2">
                <div>
                  <p className="font-bold text-slate-800">{r.motivo}</p>
                  <p className="text-[11px] text-slate-500">
                    {r.momento === 'post_cierre' ? 'Histórico post-cierre' : 'En turno (descontado)'} • {r.tipo}
                  </p>
                </div>
                <span className="font-extrabold text-slate-900">S/ {Number(r.monto).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            <h3 className="font-bold text-slate-900 text-sm">Auditoría de Caja</h3>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
            {auditoria.map((a) => (
              <div key={a.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>{a.accion}</span>
                  <span className="text-slate-500">{a.actor || 'Sistema'}</span>
                </div>
                {a.motivo && <p className="text-slate-600 mt-0.5">Motivo: {a.motivo}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}