import { useEffect, useMemo, useState } from 'react'
import {
  Banknote,
  Clock,
  CreditCard,
  Download,
  History,
  LockOpen,
  Receipt,
  RefreshCw,
  Smartphone,
  Wallet,
} from 'lucide-react'
import type {
  Combo,
  GastoCajaRow,
  MesaRow,
  Pedido,
  Producto,
  TurnoCaja,
} from '../../types/database'
import { useInstallPrompt } from '../../hooks/useInstallPrompt'

type MetodoPagoCaja = 'efectivo' | 'yape_plin' | 'tarjeta'
type FiltroMesas = 'todas' | 'libres' | 'ocupadas'

interface Props {
  nombreLocal: string
  cajeroLabel: string
  horaIngreso?: string | null
  turno: TurnoCaja | null
  turnoAbierto?: TurnoCaja | null
  ultimoTurno?: TurnoCaja | null
  mesas: MesaRow[]
  pedidos: Pedido[]
  productos: Producto[]
  gastos?: GastoCajaRow[]
  combos: Combo[]
  onActualizar: () => Promise<void> | void
  onAbrirTurno?: (montoInicial: number) => Promise<void> | void
  onCerrarTurno: () => Promise<void> | void
  onSalir: () => Promise<void> | void
  onCobrarMesa: (params: {
    mesa: MesaRow
    pedidosMesa: Pedido[]
    total: number
    metodoPago: MetodoPagoCaja
    montoRecibido: number | null
    vuelto: number | null
  }) => Promise<void>
  onAgregarExtra: (params: {
    mesa: MesaRow
    item:
      | { tipo: 'producto'; data: Producto }
      | { tipo: 'combo'; data: Combo }
  }) => Promise<void>
  onRegistrarGasto: (params: {
    tipo: string
    concepto: string
    monto: number
  }) => Promise<void>
  onNotify?: (text: string, type?: 'success' | 'error') => void
}

const BILLETES_RAPIDOS = [10, 20, 50, 100, 200]

function perteneceAMesa(pedido: Pedido, mesa: MesaRow): boolean {
  const etiqueta = (pedido.mesa_o_cliente || '').trim().toLowerCase()
  const nombreMesa = (mesa.nombre || '').trim().toLowerCase()
  const numeroMesa = `mesa ${mesa.numero}`
  return (
    etiqueta === nombreMesa ||
    etiqueta === numeroMesa ||
    etiqueta === String(mesa.numero)
  )
}

function formatearHora(iso?: string | null): string {
  if (!iso) return '--:--'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '--:--'
  return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}

export default function CajaPosPanel({
  nombreLocal,
  cajeroLabel,
  horaIngreso = null,
  turno,
  turnoAbierto = null,
  ultimoTurno = null,
  mesas,
  pedidos,
  productos,
  combos,
  gastos = [],
  onActualizar,
  onAbrirTurno,
  onCerrarTurno,
  onSalir,
  onCobrarMesa,
  onAgregarExtra,
  onRegistrarGasto,
  onNotify,
}: Props) {
  const { puedeInstalar, instalar } = useInstallPrompt()

  const mesasOrdenadas = useMemo(() => {
    if (mesas.length > 0) {
      return [...mesas].sort((a, b) => a.numero - b.numero)
    }
    return Array.from({ length: 10 }, (_, i) => ({
      id: `mesa-${i + 1}`,
      numero: i + 1,
      nombre: `Mesa ${i + 1}`,
    }))
  }, [mesas])

  const [mesaSeleccionadaId, setMesaSeleccionadaId] = useState<string>(
    () => mesasOrdenadas[0]?.id ?? ''
  )
  const [filtroMesas, setFiltroMesas] = useState<FiltroMesas>('todas')
  const [tabHistorial, setTabHistorial] = useState<'cobros' | 'salidas'>('cobros')
  const [metodoPago, setMetodoPago] = useState<MetodoPagoCaja>('efectivo')
  const [montoRecibido, setMontoRecibido] = useState<string>('')
  const [cobrando, setCobrando] = useState(false)
  const [actualizando, setActualizando] = useState(false)
  const [agregandoExtraKey, setAgregandoExtraKey] = useState<string | null>(null)
  const [modalCierreAbierto, setModalCierreAbierto] = useState(false)
  const [cerrandoTurno, setCerrandoTurno] = useState(false)

  // Apertura rápida cuando no hay turno abierto
  const [montoAperturaInput, setMontoAperturaInput] = useState<string>('0')
  const [abriendoTurno, setAbriendoTurno] = useState(false)

  // Formulario de gastos / salidas
  const [tipoGasto, setTipoGasto] = useState('Gasto menor')
  const [conceptoGasto, setConceptoGasto] = useState('')
  const [montoGasto, setMontoGasto] = useState('')
  const [guardandoGasto, setGuardandoGasto] = useState(false)

  const turnoReferencia = turnoAbierto ?? turno ?? ultimoTurno

  useEffect(() => {
    if (mesasOrdenadas.length === 0) return
    const existe = mesasOrdenadas.some((m) => m.id === mesaSeleccionadaId)
    if (!existe) {
      setMesaSeleccionadaId(mesasOrdenadas[0].id)
    }
  }, [mesasOrdenadas, mesaSeleccionadaId])

  const mesaActual = useMemo(
    () =>
      mesasOrdenadas.find((m) => m.id === mesaSeleccionadaId) ?? mesasOrdenadas[0],
    [mesasOrdenadas, mesaSeleccionadaId]
  )

  const pedidosPendientes = useMemo(
    () => pedidos.filter((p) => p.estado === 'pendiente'),
    [pedidos]
  )

  const historialTurno = useMemo(() => {
    const turnoId = turnoReferencia?.id
    if (!turnoId) return []
    return pedidos.filter((p) => p.estado === 'cobrado' && p.turno_id === turnoId)
  }, [pedidos, turnoReferencia?.id])

  const resumenPorMesa = useMemo(() => {
    const map = new Map<string, Pedido[]>()
    for (const mesa of mesasOrdenadas) {
      map.set(
        mesa.id,
        pedidosPendientes.filter((p) => perteneceAMesa(p, mesa))
      )
    }
    return map
  }, [mesasOrdenadas, pedidosPendientes])

  const mesasFiltradas = useMemo(() => {
    return mesasOrdenadas.filter((mesa) => {
      const ocupada = (resumenPorMesa.get(mesa.id)?.length ?? 0) > 0
      if (filtroMesas === 'libres') return !ocupada
      if (filtroMesas === 'ocupadas') return ocupada
      return true
    })
  }, [mesasOrdenadas, resumenPorMesa, filtroMesas])

  const pedidosMesaActual = mesaActual ? resumenPorMesa.get(mesaActual.id) ?? [] : []
  const totalCuenta = pedidosMesaActual.reduce(
    (acc, p) => acc + Number(p.total || 0),
    0
  )

  const mesasOcupadasCount = mesasOrdenadas.filter(
    (m) => (resumenPorMesa.get(m.id)?.length ?? 0) > 0
  ).length
  const mesasLibresCount = mesasOrdenadas.length - mesasOcupadasCount

  const recibidoNum = Number(montoRecibido) || 0
  const diferenciaEfectivo = recibidoNum - totalCuenta
  const vueltoCalculado =
    metodoPago === 'efectivo' ? Math.max(0, diferenciaEfectivo) : null
  const puedeCobrar =
    Boolean(mesaActual) &&
    Boolean(turnoAbierto) &&
    totalCuenta > 0 &&
    !cobrando &&
    (metodoPago !== 'efectivo' || recibidoNum >= totalCuenta)

  const seleccionarMesa = (mesa: MesaRow) => {
    setMesaSeleccionadaId(mesa.id)
    setMontoRecibido('')
  }

  const handleActualizar = async () => {
    setActualizando(true)
    try {
      await onActualizar()
    } finally {
      setActualizando(false)
    }
  }

  const handleAbrirSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onAbrirTurno) return
    const monto = Number(montoAperturaInput)
    if (Number.isNaN(monto) || monto < 0) {
      onNotify?.('Ingresa un monto inicial válido.', 'error')
      return
    }
    setAbriendoTurno(true)
    try {
      await onAbrirTurno(monto)
      setMontoAperturaInput('0')
    } finally {
      setAbriendoTurno(false)
    }
  }

  const handleCobrar = async () => {
    if (!mesaActual || !puedeCobrar) return
    setCobrando(true)
    try {
      await onCobrarMesa({
        mesa: mesaActual,
        pedidosMesa: pedidosMesaActual,
        total: totalCuenta,
        metodoPago,
        montoRecibido: metodoPago === 'efectivo' ? recibidoNum : null,
        vuelto: vueltoCalculado,
      })
      setMontoRecibido('')
    } finally {
      setCobrando(false)
    }
  }

  const handleExtra = async (
    key: string,
    item:
      | { tipo: 'producto'; data: Producto }
      | { tipo: 'combo'; data: Combo }
  ) => {
    if (!mesaActual) return
    setAgregandoExtraKey(key)
    try {
      await onAgregarExtra({ mesa: mesaActual, item })
    } finally {
      setAgregandoExtraKey(null)
    }
  }

  const handleGastoSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!turnoAbierto) {
      onNotify?.('Abre un turno de caja antes de registrar salidas.', 'error')
      return
    }
    const monto = Number(montoGasto)
    if (!conceptoGasto.trim() || !monto || monto <= 0) {
      onNotify?.('Ingresa concepto y monto válido.', 'error')
      return
    }
    setGuardandoGasto(true)
    try {
      await onRegistrarGasto({
        tipo: tipoGasto,
        concepto: conceptoGasto.trim(),
        monto,
      })
      setConceptoGasto('')
      setMontoGasto('')
    } finally {
      setGuardandoGasto(false)
    }
  }

  const confirmarCierreTurno = async () => {
    setCerrandoTurno(true)
    try {
      await onCerrarTurno()
      setModalCierreAbierto(false)
    } catch {
      // El error ya fue notificado por CajaPOS
    } finally {
      setCerrandoTurno(false)
    }
  }

  const montoInicial = Number(turno?.monto_inicial ?? 0)
  const ventasTurno = Number(turno?.total_ventas ?? 0)
  const gastosTurno = Number(turno?.total_gastos ?? 0)
  const efectivoEsperado = Number(turno?.efectivo_sistema ?? montoInicial)

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header + trazabilidad de turno */}
        <header className="bg-white border border-slate-200 rounded-2xl px-5 py-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h1 className="font-extrabold text-lg text-slate-900 truncate">
                  Caja POS · {nombreLocal}
                </h1>
                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                  <span className="truncate">{cajeroLabel}</span>
                  {horaIngreso && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Ingreso: {formatearHora(horaIngreso)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {puedeInstalar && (
                <button
                  type="button"
                  onClick={() => void instalar()}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Instalar App
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleActualizar()}
                disabled={actualizando}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-4 h-4 ${actualizando ? 'animate-spin' : ''}`} />
                Actualizar
              </button>
              <button
                type="button"
                disabled={!turnoAbierto}
                onClick={() => setModalCierreAbierto(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-45 text-white text-xs font-bold"
              >
                Cerrar Turno
              </button>
              <button
                type="button"
                onClick={() => void onSalir()}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Salir
              </button>
            </div>
          </div>

          <div
            className={`rounded-xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 text-xs ${
              turnoAbierto
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-amber-50/80 border-amber-200 text-amber-950'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 font-bold">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] uppercase ${
                    turnoAbierto
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {turnoAbierto ? 'Turno abierto' : 'Turno cerrado'}
                </span>
                <span>
                  Turno #{turnoReferencia?.id ? turnoReferencia.id.slice(0, 6) : '------'}
                </span>
                {turnoReferencia?.fecha_apertura && (
                  <span className="font-normal text-slate-600">
                    · Apertura: {formatearHora(turnoReferencia.fecha_apertura)}
                  </span>
                )}
                {!turnoAbierto && turnoReferencia?.fecha_cierre && (
                  <span className="font-normal text-slate-600">
                    · Cierre: {formatearHora(turnoReferencia.fecha_cierre)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600">
                {turnoAbierto
                  ? 'Turno activo para cobros y salidas.'
                  : `Efectivo disponible registrado: S/ ${efectivoEsperado.toFixed(2)} (puede reflejar retiros de gerencia posteriores al cierre). Abre un nuevo turno para operar.`}
              </p>
            </div>

            {!turnoAbierto && onAbrirTurno && (
              <form onSubmit={(e) => void handleAbrirSubmit(e)} className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={montoAperturaInput}
                  onChange={(e) => setMontoAperturaInput(e.target.value)}
                  placeholder="Monto inicial"
                  className="w-28 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                />
                <button
                  type="submit"
                  disabled={abriendoTurno}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5"
                >
                  <LockOpen className="w-3.5 h-3.5" />
                  {abriendoTurno ? 'Abriendo...' : 'Abrir Turno'}
                </button>
              </form>
            )}
          </div>
        </header>

        {/* KPIs del turno */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Monto Inicial</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              S/ {montoInicial.toFixed(2)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Ventas del Turno</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              S/ {ventasTurno.toFixed(2)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Gastos / Retiros</p>
            <p className="text-2xl font-black text-amber-600 mt-1">
              S/ {gastosTurno.toFixed(2)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Efectivo Esperado</p>
            <p className="text-2xl font-black text-blue-600 mt-1">
              S/ {efectivoEsperado.toFixed(2)}
            </p>
          </div>
        </section>

        {/* Grilla de cards por mesa */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Mesas del Salón</h2>
              <p className="text-xs text-slate-500">
                {pedidosPendientes.length} orden(es) activa(s)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <div className="flex rounded-xl bg-slate-100 p-1">
                {(['todas', 'libres', 'ocupadas'] as FiltroMesas[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFiltroMesas(f)}
                    className={`px-3 py-1 rounded-lg capitalize transition ${
                      filtroMesas === f
                        ? 'bg-white text-slate-900 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Libres: {mesasLibresCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                Ocupadas: {mesasOcupadasCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
            {mesasFiltradas.map((mesa) => {
              const pedidosMesa = resumenPorMesa.get(mesa.id) ?? []
              const totalMesa = pedidosMesa.reduce(
                (acc, p) => acc + Number(p.total || 0),
                0
              )
              const ocupada = pedidosMesa.length > 0
              const seleccionada = mesaActual?.id === mesa.id

              return (
                <button
                  key={mesa.id}
                  type="button"
                  onClick={() => seleccionarMesa(mesa)}
                  className={`text-left rounded-2xl p-4 border transition flex flex-col justify-between gap-3 ${
                    seleccionada
                      ? 'ring-2 ring-blue-600 border-blue-600 bg-blue-50/50'
                      : ocupada
                        ? 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
                        : 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-2xl font-black text-slate-900 leading-none">
                        {mesa.numero}
                      </span>
                      <span className="ml-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Mesa
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ocupada
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {ocupada ? 'Ocupada' : 'Libre'}
                    </span>
                  </div>

                  <div>
                    <p className="text-lg font-extrabold text-slate-900">
                      S/ {totalMesa.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ocupada
                        ? `${pedidosMesa.length} ticket(s) abierto(s)`
                        : 'Sin consumo'}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Cuenta de la mesa + Gastos e Historial del turno */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Cuenta — {mesaActual?.nombre || 'Mesa'}
                </h2>
                <p className="text-xs text-slate-500">
                  {pedidosMesaActual.length} ticket(s) agrupados
                </p>
              </div>
              <p className="text-2xl font-black text-emerald-600">
                S/ {totalCuenta.toFixed(2)}
              </p>
            </div>

            {pedidosMesaActual.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                No hay pedidos abiertos en esta mesa.
              </div>
            ) : (
              <div className="space-y-3">
                {pedidosMesaActual.map((pedido) => (
                  <div
                    key={pedido.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        Ticket #{pedido.id.slice(0, 6)} · {pedido.origen}
                      </span>
                      <span className="font-bold text-slate-900">
                        S/ {Number(pedido.total || 0).toFixed(2)}
                      </span>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1">
                      {(pedido.items || []).map((item, idx) => (
                        <li key={idx} className="flex justify-between">
                          <span>
                            {item.cantidad}x {item.nombre}
                          </span>
                          <span>
                            S/{' '}
                            {(
                              Number(item.precio || 0) * Number(item.cantidad || 0)
                            ).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Métodos de pago */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMetodoPago('efectivo')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    metodoPago === 'efectivo'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="w-4 h-4" /> Efectivo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMetodoPago('yape_plin')
                    setMontoRecibido('')
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    metodoPago === 'yape_plin'
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-4 h-4" /> Yape / Plin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMetodoPago('tarjeta')
                    setMontoRecibido('')
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    metodoPago === 'tarjeta'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4" /> Tarjeta
                </button>
                <button
                  type="button"
                  disabled={!puedeCobrar}
                  onClick={() => void handleCobrar()}
                  className="py-2.5 px-4 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white"
                >
                  {cobrando
                    ? 'Cobrado...'
                    : `Cobrar ${mesaActual?.nombre || 'Mesa'}`}
                </button>
              </div>

              {metodoPago === 'efectivo' && totalCuenta > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="monto-recibido"
                      className="text-xs font-bold uppercase tracking-wide text-slate-600"
                    >
                      Dinero recibido del cliente (S/)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMontoRecibido(totalCuenta.toFixed(2))}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                      >
                        Exacto
                      </button>
                      {BILLETES_RAPIDOS.map((billete) => (
                        <button
                          key={billete}
                          type="button"
                          onClick={() => setMontoRecibido(String(billete))}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                        >
                          S/ {billete}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <input
                      id="monto-recibido"
                      type="number"
                      step="0.10"
                      min={0}
                      placeholder="0.00"
                      value={montoRecibido}
                      onChange={(e) => setMontoRecibido(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-base font-bold text-slate-900"
                    />

                    <div
                      className={`rounded-xl px-4 py-2.5 border flex items-center justify-between ${
                        montoRecibido === ''
                          ? 'bg-white border-slate-200 text-slate-500'
                          : diferenciaEfectivo < 0
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      <span className="text-xs font-bold uppercase">
                        {montoRecibido === ''
                          ? 'Vuelto'
                          : diferenciaEfectivo < 0
                            ? 'Falta'
                            : 'Vuelto'}
                      </span>
                      <span className="text-lg font-black">
                        S/ {Math.abs(diferenciaEfectivo).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Extras rápidos */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Agregar extra a {mesaActual?.nombre || 'Mesa'}
              </p>
              <div className="flex flex-wrap gap-2">
                {productos
                  .filter((p) => p.activo !== false)
                  .map((prod) => {
                    const key = `prod-${prod.id}`
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={agregandoExtraKey === key}
                        onClick={() =>
                          void handleExtra(key, { tipo: 'producto', data: prod })
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800"
                      >
                        + {prod.nombre} (S/ {Number(prod.precio || 0).toFixed(2)})
                      </button>
                    )
                  })}
                {combos
                  .filter((c) => c.activo !== false)
                  .map((combo) => {
                    const key = `combo-${combo.id}`
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={agregandoExtraKey === key}
                        onClick={() =>
                          void handleExtra(key, { tipo: 'combo', data: combo })
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-900"
                      >
                        + {combo.nombre} (S/{' '}
                        {Number(combo.precio_combo || 0).toFixed(2)})
                      </button>
                    )
                  })}
              </div>
            </div>
          </div>

          {/* Columna lateral: Gastos + Historial del turno */}
          <div className="space-y-6">
            <form
              onSubmit={(e) => void handleGastoSubmit(e)}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-600" />
                <h2 className="font-bold text-slate-900">
                  Gastos / Salidas del Turno
                </h2>
              </div>

              <select
                value={tipoGasto}
                onChange={(e) => setTipoGasto(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                <option value="Gasto menor">Gasto menor</option>
                <option value="Compra insumo">Compra insumo</option>
                <option value="Retiro gerencia">Retiro gerencia</option>
              </select>

              <input
                type="text"
                placeholder="Concepto (ej: cremas, bolsas)"
                value={conceptoGasto}
                onChange={(e) => setConceptoGasto(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />

              <input
                type="number"
                step="0.10"
                min={0}
                placeholder="Monto (S/)"
                value={montoGasto}
                onChange={(e) => setMontoGasto(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />

              <button
                type="submit"
                disabled={!turnoAbierto || guardandoGasto}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold"
              >
                {guardandoGasto ? 'Registrando...' : 'Registrar Salida'}
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-blue-600" />
                  <h2 className="font-bold text-slate-900">Historial del Turno</h2>
                </div>
                <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTabHistorial('cobros')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      tabHistorial === 'cobros'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cobros ({historialTurno.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabHistorial('salidas')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      tabHistorial === 'salidas'
                        ? 'bg-white text-amber-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Salidas ({gastos.length})
                  </button>
                </div>
              </div>

              {tabHistorial === 'cobros' ? (
                historialTurno.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Aún no hay tickets cobrados en este turno.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {historialTurno.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {p.mesa_o_cliente || 'Mesa'} · #{p.id.slice(0, 6)}
                          </p>
                          <p className="text-[11px] text-slate-500 capitalize">
                            {p.metodo_pago} · {p.origen}
                          </p>
                        </div>
                        <span className="font-black text-emerald-700 shrink-0">
                          S/ {Number(p.total || 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : gastos.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No hay gastos o salidas en este turno.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {gastos.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 text-xs bg-amber-50/50 border border-amber-200/80 rounded-xl px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {g.motivo || g.concepto || 'Salida sin detalle'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {g.tipo || 'Gasto'} · {formatearHora(g.created_at)}
                        </p>
                      </div>
                      <span className="font-black text-amber-700 shrink-0">
                        - S/ {Number(g.monto || 0).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Pop-up de confirmación de cierre de turno */}
      {modalCierreAbierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Cerrar caja del turno
                </h3>
                <p className="text-xs text-slate-500">
                  Confirma que los montos y tickets cuadren antes de cerrar.
                </p>
              </div>
              <button
                type="button"
                disabled={cerrandoTurno}
                onClick={() => setModalCierreAbierto(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-slate-500 font-semibold">Monto Inicial</p>
                <p className="text-base font-black text-slate-900 mt-0.5">
                  S/ {montoInicial.toFixed(2)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-slate-500 font-semibold">Ventas del Turno</p>
                <p className="text-base font-black text-emerald-600 mt-0.5">
                  S/ {ventasTurno.toFixed(2)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-slate-500 font-semibold">Gastos / Retiros</p>
                <p className="text-base font-black text-amber-600 mt-0.5">
                  S/ {gastosTurno.toFixed(2)}
                </p>
              </div>
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3">
                <p className="text-blue-700 font-semibold">Efectivo Esperado</p>
                <p className="text-base font-black text-blue-700 mt-0.5">
                  S/ {efectivoEsperado.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Historial del turno ({historialTurno.length} cobro(s))
              </p>
              <div className="max-h-44 overflow-y-auto space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                {historialTurno.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3">
                    Sin cobros registrados en este turno.
                  </p>
                ) : (
                  historialTurno.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs bg-white border border-slate-200/80 rounded-lg px-3 py-2"
                    >
                      <span className="font-semibold text-slate-800 truncate">
                        {p.mesa_o_cliente || 'Mesa'} · #{p.id.slice(0, 6)} ({p.metodo_pago})
                      </span>
                      <span className="font-black text-emerald-700 shrink-0">
                        S/ {Number(p.total || 0).toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={cerrandoTurno}
                onClick={() => setModalCierreAbierto(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={cerrandoTurno}
                onClick={() => void confirmarCierreTurno()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-extrabold"
              >
                {cerrandoTurno ? 'Cerrando...' : 'Confirmar cierre de caja'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}