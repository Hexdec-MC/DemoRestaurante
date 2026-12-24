import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useTenant } from '../context/TenantContext'
import CajaPosPanel from '../components/caja/CajaPosPanel'
import type { Combo, MesaRow, Pedido, Producto, TurnoCaja } from '../types/database'

type MetodoPagoCaja = 'efectivo' | 'yape_plin' | 'tarjeta'

interface Props {
  onSalir?: () => void | Promise<void>
  onNotify?: (text: string, type?: 'success' | 'error') => void
}

function mapMetodoPagoDb(metodo: MetodoPagoCaja): 'efectivo' | 'yape' | 'plin' {
  if (metodo === 'efectivo') return 'efectivo'
  return 'yape'
}

  export interface GastoCajaItem {
  id: string
  turno_id: string | null
  tipo: string | null
  motivo: string | null
  concepto?: string | null
  monto: number
  registrado_por?: string | null
  created_at: string
}

export default function CajaPOS({ onSalir, onNotify }: Props) {
  const { local } = useTenant()
  const localId = local?.id ?? ''

  const [turno, setTurno] = useState<TurnoCaja | null>(null)
  const [mesas, setMesas] = useState<MesaRow[]>([])
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [combos, setCombos] = useState<Combo[]>([])

  const [gastosTurno, setGastosTurno] = useState<GastoCajaItem[]>([])
  const [cargando, setCargando] = useState(true)
  const [cajeroLabel, setCajeroLabel] = useState('Caja')

  const notify = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      if (onNotify) {
        onNotify(text, type)
      } else if (type === 'error') {
        window.alert(text)
      }
    },
    [onNotify]
  )

  const cargarTodo = useCallback(async () => {
    if (!localId) {
      setCargando(false)
      return
    }

    setCargando(true)
    try {
      const [turnoRes, mesasRes, pedidosRes, productosRes, combosRes] = await Promise.all([
        supabase
          .from('turnos_caja')
          .select('*')
          .eq('local_id', localId)
          .eq('estado', 'abierto')
          .order('fecha_apertura', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('mesas')
          .select('id, numero, nombre')
          .eq('local_id', localId)
          .order('numero', { ascending: true }),
        supabase
          .from('pedidos')
          .select('*')
          .eq('local_id', localId)
          .order('created_at', { ascending: false }),
        supabase
          .from('productos')
          .select('*')
          .eq('local_id', localId)
          .order('nombre', { ascending: true }),
        supabase
          .from('combos')
          .select('*')
          .eq('local_id', localId)
          .order('nombre', { ascending: true }),
      ])

      if (turnoRes.error) {
        notify('Error al cargar turno: ' + turnoRes.error.message, 'error')
      }
      setTurno((turnoRes.data as TurnoCaja) ?? null)

      const turnoActualId = (turnoRes.data as TurnoCaja | null)?.id ?? null
      if (turnoActualId) {
        const gastosRes = await supabase
          .from('gastos_caja')
          .select('id, turno_id, tipo, motivo, concepto, monto, registrado_por, created_at')
          .eq('local_id', localId)
          .eq('turno_id', turnoActualId)
          .order('created_at', { ascending: false })

        setGastosTurno((gastosRes.data as GastoCajaItem[]) ?? [])
      } else {
        setGastosTurno([])
      }

      if (mesasRes.data) setMesas(mesasRes.data as MesaRow[])
      if (pedidosRes.data) setPedidos(pedidosRes.data as Pedido[])
      if (productosRes.data) setProductos(productosRes.data as Producto[])
      if (combosRes.data) setCombos(combosRes.data as Combo[])

      const cajeroSession = sessionStorage.getItem('caja_usuario')
      if (cajeroSession) {
        setCajeroLabel(`Cajero: ${cajeroSession}`)
      }
    }
    
    finally {
      setCargando(false)
    }
  }, [localId, notify])

  useEffect(() => {
    void cargarTodo()
  }, [cargarTodo])

  const pedidosTurnoCobrados = useMemo(() => {
    if (!turno?.id) return []
    return pedidos.filter((p) => p.estado === 'cobrado' && p.turno_id === turno.id)
  }, [pedidos, turno?.id])

  const ventasCalculadasTurno = useMemo(
    () => pedidosTurnoCobrados.reduce((acc, p) => acc + Number(p.total || 0), 0),
    [pedidosTurnoCobrados]
  )

  const turnoSincronizado = useMemo<TurnoCaja | null>(() => {
    if (!turno) return null
    const montoInicial = Number(turno.monto_inicial || 0)
    const totalGastos = Number(turno.total_gastos || 0)
    const efectivoCobrado = pedidosTurnoCobrados
      .filter((p) => p.metodo_pago === 'efectivo')
      .reduce((acc, p) => acc + Number(p.total || 0), 0)
    const digitalCobrado = pedidosTurnoCobrados
      .filter((p) => p.metodo_pago !== 'efectivo')
      .reduce((acc, p) => acc + Number(p.total || 0), 0)

    const ventasFinales =
      pedidosTurnoCobrados.length > 0
        ? ventasCalculadasTurno
        : Number(turno.total_ventas || 0)

    const efectivoFinal =
      pedidosTurnoCobrados.length > 0
        ? Math.max(0, montoInicial + efectivoCobrado - totalGastos)
        : Number(turno.efectivo_sistema ?? montoInicial)

    return {
      ...turno,
      total_ventas: ventasFinales,
      total_yape_plin:
        pedidosTurnoCobrados.length > 0
          ? digitalCobrado
          : Number(turno.total_yape_plin || 0),
      efectivo_sistema: efectivoFinal,
    }
  }, [turno, pedidosTurnoCobrados, ventasCalculadasTurno])

  const handleCobrarMesa = async ({
    pedidosMesa,
    total,
    metodoPago,
    montoRecibido,
    vuelto,
  }: {
    mesa: MesaRow
    pedidosMesa: Pedido[]
    total: number
    metodoPago: MetodoPagoCaja
    montoRecibido: number | null
    vuelto: number | null
  }) => {
    if (!localId || pedidosMesa.length === 0) return

    const ids = pedidosMesa.map((p) => p.id)
    const metodoDb = mapMetodoPagoDb(metodoPago)
    const turnoIdActual = turno?.id ?? null

    const { error } = await supabase
      .from('pedidos')
      .update({
        estado: 'cobrado',
        metodo_pago: metodoDb,
        turno_id: turnoIdActual,
      })
      .in('id', ids)
      .eq('local_id', localId)

    if (error) {
      notify('Error al cobrar la mesa: ' + error.message, 'error')
      return
    }

    if (turnoIdActual && turno) {
      const { data: cobradosTurno, error: cobradosError } = await supabase
        .from('pedidos')
        .select('total, metodo_pago')
        .eq('local_id', localId)
        .eq('turno_id', turnoIdActual)
        .eq('estado', 'cobrado')

      if (!cobradosError && cobradosTurno) {
        const totalEfectivoCobrado = cobradosTurno
          .filter((p) => p.metodo_pago === 'efectivo')
          .reduce((acc, p) => acc + Number(p.total || 0), 0)

        const efectivoSistemaReal = Math.max(
          0,
          Number(turno.monto_inicial || 0) +
            totalEfectivoCobrado -
            Number(turno.total_gastos || 0)
        )

        const { error: turnoError } = await supabase
          .from('turnos_caja')
          .update({
            efectivo_sistema: efectivoSistemaReal,
          })
          .eq('id', turnoIdActual)
          .eq('local_id', localId)

        if (turnoError) {
          notify(
            'Mesa cobrada, pero no se pudo actualizar el turno: ' + turnoError.message,
            'error'
          )
        }
      }
    } else if (!turnoIdActual) {
      notify('Mesa cobrada sin turno abierto (turno_id quedó vacío).', 'error')
    }

    const detalleVuelto =
      metodoPago === 'efectivo' && montoRecibido !== null && vuelto !== null
        ? ` · Recibido S/ ${montoRecibido.toFixed(2)}, vuelto S/ ${vuelto.toFixed(2)}`
        : ''
    notify(`Cobro registrado (S/ ${total.toFixed(2)})${detalleVuelto}.`)
    await cargarTodo()
  }

  const handleAgregarExtra = async ({
    mesa,
    item,
  }: {
    mesa: MesaRow
    item: { tipo: 'producto'; data: Producto } | { tipo: 'combo'; data: Combo }
  }) => {
    if (!localId) return

    const esCombo = item.tipo === 'combo'
    const precio = esCombo
      ? Number(item.data.precio_combo || 0)
      : Number(item.data.precio || 0)
    const nombre = item.data.nombre

    const { error } = await supabase.from('pedidos').insert({
      local_id: localId,
      mesa_o_cliente: mesa.nombre || `Mesa ${mesa.numero}`,
      items: [{ id: item.data.id, nombre, cantidad: 1, precio }],
      total: precio,
      metodo_pago: 'pendiente',
      origen: 'caja',
      estado: 'pendiente',
      turno_id: turno?.id ?? null,
    })

    if (error) {
      notify('No se pudo agregar el extra: ' + error.message, 'error')
      return
    }

    notify(`Agregado "${nombre}" a ${mesa.nombre || `Mesa ${mesa.numero}`}.`)
    await cargarTodo()
  }

  const handleRegistrarGasto = async ({
    tipo,
    concepto,
    monto,
  }: {
    tipo: string
    concepto: string
    monto: number
  }) => {
    if (!localId || !turno?.id) {
      notify('No hay un turno de caja abierto.', 'error')
      return
    }

    const motivoLimpio = concepto.trim()
    if (!motivoLimpio) {
      notify('Ingresa un concepto para la salida.', 'error')
      return
    }

    const { error } = await supabase.from('gastos_caja').insert({
      local_id: localId,
      turno_id: turno.id,
      tipo,
      motivo: motivoLimpio,
      monto,
      registrado_por: cajeroLabel,
    })

    if (error) {
      notify('Error al registrar salida: ' + error.message, 'error')
      return
    }

    const nuevoTotalGastos = Number(turno.total_gastos || 0) + monto
    const efectivoActual = Number(
      turnoSincronizado?.efectivo_sistema ?? turno.efectivo_sistema ?? 0
    )

    const { error: turnoError } = await supabase
      .from('turnos_caja')
      .update({
        total_gastos: nuevoTotalGastos,
        efectivo_sistema: Math.max(0, efectivoActual - monto),
      })
      .eq('id', turno.id)
      .eq('local_id', localId)

    if (turnoError) {
      notify(
        'Salida registrada, pero falló actualizar turno: ' + turnoError.message,
        'error'
      )
    }

    notify('Salida registrada.')
    await cargarTodo()
  }

  const handleCerrarTurno = async () => {
    if (!turno?.id || !localId) return

    const esperado = Number(
      turnoSincronizado?.efectivo_sistema ?? turno.efectivo_sistema ?? 0
    )
    const digitalTurno = Number(turnoSincronizado?.total_yape_plin ?? 0)

    const { error } = await supabase
      .from('turnos_caja')
      .update({
        estado: 'cerrado',
        fecha_cierre: new Date().toISOString(),
        efectivo_sistema: esperado,
        efectivo_calculado: esperado,
        efectivo_declarado: esperado,
        total_yape_plin: digitalTurno,
      })
      .eq('id', turno.id)
      .eq('local_id', localId)

    if (error) {
      notify('Error al cerrar turno: ' + error.message, 'error')
      throw error
    }

    await supabase.from('auditoria_caja').insert({
      local_id: localId,
      turno_id: turno.id,
      actor: cajeroLabel,
      accion: 'cierre_turno',
      detalle: `Cierre confirmado con efectivo S/ ${esperado.toFixed(2)} y digital S/ ${digitalTurno.toFixed(2)}`,
    })

    notify('Turno cerrado correctamente.')
    await cargarTodo()
  }

  const handleSalir = async () => {
    if (onSalir) {
      await onSalir()
      return
    }
    sessionStorage.removeItem('caja_usuario')
    await supabase.auth.signOut()
  }

  if (cargando && mesas.length === 0) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center text-sm font-semibold text-slate-500">
        Cargando Caja POS...
      </div>
    )
  }

  return (
    <CajaPosPanel
      nombreLocal={local?.nombre || 'Restaurante'}
      cajeroLabel={cajeroLabel}
      turno={turnoSincronizado}
      mesas={mesas}
      pedidos={pedidos}
      productos={productos}
      combos={combos}
      gastos={gastosTurno}
      onActualizar={cargarTodo}
      onCerrarTurno={handleCerrarTurno}
      onSalir={handleSalir}
      onCobrarMesa={handleCobrarMesa}
      onAgregarExtra={handleAgregarExtra}
      onRegistrarGasto={handleRegistrarGasto}
      onNotify={notify}
    />
  )
}