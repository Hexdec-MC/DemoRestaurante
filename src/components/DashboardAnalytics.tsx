import { useMemo, useState } from 'react'
import {
  Award,
  Download,
  Printer,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type { GastoCajaRow, Pedido, TurnoCaja } from '../types/database'

type RangoAnalytics = '7d' | '30d' | 'todo'

interface Props {
  nombreLocal?: string
  metaDiaria: number
  turnoAbierto?: TurnoCaja | null
  turnos?: TurnoCaja[]
  pedidos: Pedido[]
  gastos?: GastoCajaRow[]
  onNotify?: (text: string, type?: 'success' | 'error') => void
}

function normalizarOrigen(origen?: string | null): 'caja' | 'qr' {
  const limpio = (origen || '').trim().toLowerCase()
  if (limpio === 'caja' || limpio === 'mostrador') return 'caja'
  return 'qr'
}

function formatearFechaCorta(iso?: string | null): string {
  if (!iso) return 'Hoy'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return 'Hoy'
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
}

export default function DashboardAnalytics({
  nombreLocal,
  metaDiaria,
  turnoAbierto = null,
  turnos = [],
  pedidos,
  gastos = [],
}: Props) {
  const nombreSeguro = (nombreLocal || 'Restaurante').trim()
  const turnoActivo =
    turnoAbierto ?? turnos.find((t) => t.estado === 'abierto') ?? null
  const [rango, setRango] = useState<RangoAnalytics>('todo')

  const corteFecha = useMemo(() => {
    if (rango === 'todo') return null
    const dias = rango === '7d' ? 7 : 30
    return Date.now() - dias * 24 * 60 * 60 * 1000
  }, [rango])

  const pedidosCobrados = useMemo(() => {
    return pedidos.filter((p) => {
      if (p.estado !== 'cobrado') return false
      if (!corteFecha) return true
      const ts = new Date(p.created_at || '').getTime()
      return Number.isNaN(ts) || ts >= corteFecha
    })
  }, [pedidos, corteFecha])

  const gastosFiltrados = useMemo(() => {
    return gastos.filter((g) => {
      if (!corteFecha) return true
      const ts = new Date(g.created_at || '').getTime()
      return Number.isNaN(ts) || ts >= corteFecha
    })
  }, [gastos, corteFecha])

  const totalGastos = useMemo(
    () => gastosFiltrados.reduce((acc, g) => acc + Number(g.monto || 0), 0),
    [gastosFiltrados]
  )

  const totalIngresos = useMemo(
    () => pedidosCobrados.reduce((acc, p) => acc + Number(p.total || 0), 0),
    [pedidosCobrados]
  )

  const totalEfectivo = useMemo(
    () =>
      pedidosCobrados
        .filter((p) => (p.metodo_pago || '').toLowerCase() === 'efectivo')
        .reduce((acc, p) => acc + Number(p.total || 0), 0),
    [pedidosCobrados]
  )

  const totalDigital = useMemo(
    () =>
      pedidosCobrados
        .filter((p) => (p.metodo_pago || '').toLowerCase() !== 'efectivo')
        .reduce((acc, p) => acc + Number(p.total || 0), 0),
    [pedidosCobrados]
  )

  const efectivoTurno = useMemo(() => {
    if (!turnoActivo) return totalEfectivo
    const montoInicial = Number(turnoActivo.monto_inicial || 0)
    const gastosTurno =
      gastos.length > 0
        ? gastos
            .filter((g) => g.turno_id === turnoActivo.id)
            .reduce((acc, g) => acc + Number(g.monto || 0), 0)
        : Number(turnoActivo.total_gastos || 0)

    const cobrosTurnoEfectivo = pedidos
      .filter(
        (p) =>
          p.estado === 'cobrado' &&
          p.turno_id === turnoActivo.id &&
          (p.metodo_pago || '').toLowerCase() === 'efectivo'
      )
      .reduce((acc, p) => acc + Number(p.total || 0), 0)

    return Math.max(0, montoInicial + cobrosTurnoEfectivo - gastosTurno)
  }, [turnoActivo, gastos, pedidos, totalEfectivo])

  const ticketPromedio =
    pedidosCobrados.length > 0 ? totalIngresos / pedidosCobrados.length : 0

  const porcentajeMeta =
    metaDiaria > 0 ? Math.min(999, Math.round((totalIngresos / metaDiaria) * 100)) : 0

  const pctEfectivo =
    totalIngresos > 0 ? Math.round((totalEfectivo / totalIngresos) * 100) : 0
  const pctDigital =
    totalIngresos > 0 ? Math.round((totalDigital / totalIngresos) * 100) : 0

  const seriesPorDia = useMemo(() => {
    const mapa = new Map<
      string,
      { label: string; total: number; caja: number; qr: number }
    >()

    for (const p of pedidosCobrados) {
      const label = formatearFechaCorta(p.created_at)
      const actual = mapa.get(label) || { label, total: 0, caja: 0, qr: 0 }
      const monto = Number(p.total || 0)
      actual.total += monto
      if (normalizarOrigen(p.origen) === 'caja') actual.caja += monto
      else actual.qr += monto
      mapa.set(label, actual)
    }

    return Array.from(mapa.values())
  }, [pedidosCobrados])

  const maxSerieTotal = useMemo(
    () => Math.max(1, ...seriesPorDia.map((d) => d.total)),
    [seriesPorDia]
  )

  const topPlatos = useMemo(() => {
    const mapa = new Map<string, { nombre: string; unidades: number; ingreso: number }>()

    for (const pedido of pedidosCobrados) {
      const items = pedido.items || []
      const sumaPrecios = items.reduce((acc, i) => acc + Number(i.precio || 0), 0)
      const totalPedido = Number(pedido.total || 0)

      for (const item of items) {
        const nombre = item.nombre || 'Ítem'
        const cantidad = Number(item.cantidad || 0)
        const precioItem = Number(item.precio || 0)

        let ingresoItem = precioItem * cantidad
        if (sumaPrecios === 0 && totalPedido > 0 && items.length > 0) {
          ingresoItem = totalPedido / items.length
        }

        const prev = mapa.get(nombre) || { nombre, unidades: 0, ingreso: 0 }
        prev.unidades += cantidad
        prev.ingreso += ingresoItem
        mapa.set(nombre, prev)
      }
    }

    return Array.from(mapa.values())
      .sort((a, b) => b.unidades - a.unidades || b.ingreso - a.ingreso)
      .slice(0, 5)
  }, [pedidosCobrados])

  const maxUnidadesTop = Math.max(1, topPlatos[0]?.unidades ?? 1)
  const reyPlato = topPlatos[0]?.nombre ?? 'Sin ventas'

  const exportarCsv = () => {
    const filasVentas = [
      ['tipo_registro', 'id', 'fecha', 'detalle', 'origen_o_tipo', 'metodo_o_actor', 'turno_id', 'monto'],
      ...pedidosCobrados.map((p) => [
        'venta',
        p.id,
        p.created_at || '',
        `"${(p.mesa_o_cliente || '').replace(/"/g, '""')}"`,
        p.origen || '',
        p.metodo_pago || '',
        p.turno_id || '',
        Number(p.total || 0).toFixed(2),
      ]),
      ...gastosFiltrados.map((g) => [
        'gasto',
        g.id,
        g.created_at || '',
        `"${(g.motivo || g.concepto || '').replace(/"/g, '""')}"`,
        g.tipo || 'Gasto',
        g.registrado_por || 'Caja',
        g.turno_id || '',
        (-Math.abs(Number(g.monto || 0))).toFixed(2),
      ]),
    ]
    const csv = filasVentas.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ventas-y-gastos-${nombreSeguro.toLowerCase().replace(/\s+/g, '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Vista analítica de ventas y caja
          </h2>
          <p className="text-xs text-slate-500">
            Meta de referencia: S/ {Number(metaDiaria || 0).toFixed(2)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportarCsv}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Exportar ventas (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Imprimir cierre
          </button>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(
              [
                { id: '7d', label: '7 días' },
                { id: '30d', label: '30 días' },
                { id: 'todo', label: 'Todo' },
              ] as { id: RangoAnalytics; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRango(opt.id)}
                className={`px-3 py-1 rounded-lg transition ${
                  rango === opt.id
                    ? 'bg-slate-900 text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Efectivo Turno</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {turnoActivo ? 'Caja abierta' : 'Sin turno'}
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900">
            S/ {efectivoTurno.toFixed(2)}
          </p>
          <div className="flex items-center justify-between text-xs text-blue-600 font-semibold bg-blue-50/60 px-3 py-1.5 rounded-xl">
            <span>{pctEfectivo}% de ingresos</span>
            <span>{porcentajeMeta}%</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Digital / Tarjeta</span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700">
              Digital
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900">
            S/ {totalDigital.toFixed(2)}
          </p>
          <div className="flex items-center justify-between text-xs text-blue-600 font-semibold bg-blue-50/60 px-3 py-1.5 rounded-xl">
            <span>Digital: {pctDigital}%</span>
            <span>{porcentajeMeta}%</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Gastos Chicos</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
              Salida turno
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900">
            S/ {totalGastos.toFixed(2)}
          </p>
          <div className="flex items-center justify-between text-xs text-blue-600 font-semibold bg-blue-50/60 px-3 py-1.5 rounded-xl">
            <span>{gastosFiltrados.length} salida(s)</span>
            <span>{pedidosCobrados.length} cobros</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
            <span>Ticket Promedio</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {pedidosCobrados.length} cobros
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900">
            S/ {ticketPromedio.toFixed(2)}
          </p>
          <div className="flex items-center justify-between text-xs text-blue-600 font-semibold bg-blue-50/60 px-3 py-1.5 rounded-xl">
            <span>Meta diaria: S/ {Number(metaDiaria || 0).toFixed(0)} ({porcentajeMeta}%)</span>
          </div>
        </div>
      </section>

      {/* Gráficos superiores */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900">Tendencia de Ingresos</h3>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              Acumulado: S/ {totalIngresos.toFixed(2)}
            </span>
          </div>

          {seriesPorDia.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              Sin cobros en el rango seleccionado.
            </div>
          ) : (
            <div className="h-52 flex items-end gap-4 px-4 pt-6 border-b border-l border-slate-200">
              {seriesPorDia.map((d) => {
                const alturaPct = Math.max(8, Math.round((d.total / maxSerieTotal) * 100))
                return (
                  <div
                    key={d.label}
                    className="flex-1 flex flex-col items-center justify-end h-full gap-2"
                  >
                    <span className="text-[11px] font-bold text-slate-700">
                      S/ {d.total.toFixed(0)}
                    </span>
                    <div
                      className="w-12 max-w-full rounded-t-lg bg-blue-600 transition-all"
                      style={{ height: `${alturaPct}%` }}
                    />
                    <span className="text-[11px] text-slate-500">{d.label}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-slate-900">Origen: QR vs Mostrador</h3>
          </div>

          {seriesPorDia.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              Sin datos de origen.
            </div>
          ) : (
            <div className="h-52 flex flex-col justify-between">
              <div className="flex-1 flex items-end justify-center gap-6 px-4 pt-6 border-b border-l border-slate-200">
                {seriesPorDia.map((d) => {
                  const hCaja = Math.max(4, Math.round((d.caja / maxSerieTotal) * 100))
                  const hQr = Math.max(4, Math.round((d.qr / maxSerieTotal) * 100))
                  return (
                    <div key={d.label} className="flex items-end gap-2 h-full">
                      <div
                        title={`Caja: S/ ${d.caja.toFixed(2)}`}
                        className="w-6 rounded-t-md bg-blue-600"
                        style={{ height: `${d.caja > 0 ? hCaja : 0}%` }}
                      />
                      <div
                        title={`Carta QR: S/ ${d.qr.toFixed(2)}`}
                        className="w-6 rounded-t-md bg-teal-600"
                        style={{ height: `${d.qr > 0 ? hQr : 0}%` }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center justify-center gap-5 pt-3 text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" /> Caja
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" /> Carta QR
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Método de pago + Top 5 */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900">Distribución por Método de Pago</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex items-center justify-center">
              <div
                className="w-36 h-36 rounded-full flex items-center justify-center"
                style={{
                  background: `conic-gradient(#2563eb 0% ${pctEfectivo}%, #7c3aed ${pctEfectivo}% 100%)`,
                }}
              >
                <div className="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Total
                  </span>
                  <span className="text-base font-black text-slate-900">
                    S/ {totalIngresos.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Efectivo</p>
                  <p className="text-[11px] text-slate-500">{pctEfectivo}%</p>
                </div>
                <span className="font-black text-slate-900">
                  S/ {totalEfectivo.toFixed(2)}
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Yape / Plin</p>
                  <p className="text-[11px] text-slate-500">{pctDigital}%</p>
                </div>
                <span className="font-black text-slate-900">
                  S/ {totalDigital.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-slate-900">Top 5 Platos Más Vendidos</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
              Rey: {reyPlato}
            </span>
          </div>

          {topPlatos.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Sin platos vendidos en este rango.
            </p>
          ) : (
            <div className="space-y-3">
              {topPlatos.map((plato, idx) => {
                const anchoPct = Math.max(8, Math.round((plato.unidades / maxUnidadesTop) * 100))
                return (
                  <div
                    key={plato.nombre}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900 truncate">
                        #{idx + 1} {plato.nombre}
                      </span>
                      <span className="font-black text-emerald-700 shrink-0">
                        S/ {plato.ingreso.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{plato.unidades} unidades</span>
                      <span>{anchoPct}% vs #1</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${anchoPct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Historial de gastos a ancho completo */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900">Historial de Gastos y Salidas</h2>
            <p className="text-xs text-slate-500">
              {gastosFiltrados.length} registro(s) en el periodo seleccionado
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black">
            Total: S/ {totalGastos.toFixed(2)}
          </span>
        </div>

        {gastosFiltrados.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
            No hay gastos registrados en este periodo.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wide text-[11px]">
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Tipo</th>
                  <th className="py-2 pr-3">Motivo</th>
                  <th className="py-2 pr-3">Registrado por</th>
                  <th className="py-2 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gastosFiltrados.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                      {new Date(g.created_at).toLocaleString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                        {g.tipo || 'Gasto'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {g.motivo || g.concepto || 'Sin detalle'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {g.registrado_por || 'Caja'}
                    </td>
                    <td className="py-2.5 text-right font-black text-amber-700 whitespace-nowrap">
                      - S/ {Number(g.monto || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}