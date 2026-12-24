import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useTenant } from '../context/TenantContext'
import CajaPosPanel from '../components/caja/CajaPosPanel'
import type { Combo, GastoCajaRow, MesaRow, Pedido, Producto, TurnoCaja } from '../types/database'

type MetodoPagoCaja = 'efectivo' | 'yape_plin' | 'tarjeta'

interface Props {
  onSalir?: () => void | Promise<void>
  onNotify?: (text: string, type?: 'success' | 'error') => void
}

function mapMetodoPagoDb(metodo: MetodoPagoCaja): 'efectivo' | 'yape' | 'plin' {
  if (metodo === 'efectivo') return 'efectivo'
  return 'yape'
}

export default function CajaPOS({ onSalir, onNotify }: Props) {
  const { local } = useTenant()
  const localId = local?.id ?? ''

  const [turnoAbierto, setTurnoAbierto] = useState<TurnoCaja | null>(null)
  const [ultimoTurno, setUltimoTurno] = useState<TurnoCaja | null>(null)
  const [gastosTurno, setGastosTurno] = useState<GastoCajaRow[]>([])
  const [mesas, setMesas] = useState<MesaRow[]>([])
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [combos, setCombos] = useState<Combo[]>([])
  const [cargando, setCargando] = useState(true)
  const [cajeroLabel, setCajeroLabel] = useState('Caja')
  const [horaIngreso, setHoraIngreso] = useState<string | null>(null)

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
      const [
        turnoAbiertoRes,
        ultimoTurnoRes,
        mesasRes,
        pedidosRes,
        productosRes,
        combosRes,
      ] = await Promise.all([
        supabase
          .from('turnos_caja')
          .select('*')
          .eq('local_id', localId)
          .eq('estado', 'abierto')
          .order('fecha_apertura', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('turnos_caja')
          .select('*')
          .eq('local_id', localId)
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

      if (turnoAbiertoRes.error) {
        notify('Error al cargar turno: ' + turnoAbiertoRes.error.message, 'error')
      }

      const abierto = (turnoAbiertoRes.data as TurnoCaja | null) ?? null
      const ultimo = (ultimoTurnoRes.data as TurnoCaja | null) ?? abierto

      setTurnoAbierto(abierto)
      setUltimoTurno(ultimo)

      const turnoReferenciaId = abierto?.id ?? ultimo?.id ?? null
      if (turnoReferenciaId) {
        const { data: gastosData } = await supabase
          .from('gastos_caja')
          .select('*')
          .eq('local_id', localId)
          .eq('turno_id', turnoReferenciaId)
          .order('created_at', { ascending: false })

        setGastosTurno((gastosData as GastoCajaRow[]) ?? [])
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

      let ingresoGuardado = sessionStorage.getItem('caja_hora_ingreso')
      if (!ingresoGuardado) {
        ingresoGuardado = new Date().toISOString()
        sessionStorage.setItem('caja_hora_ingreso', ingresoGuardado)
      }
      setHoraIngreso(ingresoGuardado)
    } finally {
      setCargando(false)
    }
  }, [localId, notify])

  useEffect(() => {
    void cargarTodo()
  }, [cargarTodo])

  const turnoBase = turnoAbierto ?? ultimoTurno

  const pedidosTurnoCobrados = useMemo(() => {
    if (!turnoBase?.id) return []
    return pedidos.filter((p) => p.estado === 'cobrado' && p.turno_id === turnoBase.id)
  }, [pedidos, turnoBase?.id])

  const totalGastosTurno = useMemo(() => {
    if (gastosTurno.length > 0) {
      return gastosTurno.reduce((acc, g) => acc + Number(g.monto || 0), 0)
    }
    return Number(turnoBase?.total_gastos || 0)
  }, [gastosTurno, turnoBase?.total_gastos])

  const turnoSincronizado = useMemo<TurnoCaja | null>(() => {
    if (!turnoBase) return null
    const montoInicial = Number(turnoBase.monto_inicial || 0)
    const efectivoCobrado = pedidosTurnoCobrados
      .filter((p) => p.metodo_pago === 'efectivo')
      .reduce((acc, p) => acc + Number(p.total || 0), 0)
    const digitalCobrado = pedidosTurnoCobrados
      .filter((p) => p.metodo_pago !== 'efectivo')
      .reduce((acc, p) => acc + Number(p.total || 0), 0)

    const ventasFinales =
      pedidosTurnoCobrados.length > 0
        ? efectivoCobrado + digitalCobrado
        : Number(turnoBase.total_ventas || 0)

    const efectivoCalculado = Math.max(0, montoInicial + efectivoCobrado - totalGastosTurno)
    const efectivoFinal =
      turnoBase.estado === 'abierto'
        ? efectivoCalculado
        : Number(turnoBase.efectivo_sistema ?? efectivoCalculado)

    return {
      ...turnoBase,
      total_gastos: totalGastosTurno,
      total_ventas: ventasFinales,
      total_yape_plin:
        pedidosTurnoCobrados.length > 0
          ? digitalCobrado
          : Number(turnoBase.total_yape_plin || 0),
      efectivo_sistema: efectivoFinal,
    }
  }, [turnoBase, pedidosTurnoCobrados, totalGastosTurno])

  const handleAbrirTurno = async (montoInicialInput: number) => {
    if (!localId) return
    if (turnoAbierto) {
      notify('Ya existe un turno abierto.', 'error')
      return
    }

    const montoInicial = Math.max(0, Number(montoInicialInput || 0))
    const { data, error } = await supabase
      .from('turnos_caja')
      .insert({
        local_id: localId,
        estado: 'abierto',
        fecha_apertura: new Date().toISOString(),
        monto_inicial: montoInicial,
        efectivo_sistema: montoInicial,
        total_ventas: 0,
        total_gastos: 0,
        total_yape_plin: 0,
      })
      .select('*')
      .single()

    if (error) {
      notify('No se pudo abrir el turno: ' + error.message, 'error')
      return
    }

    await supabase.from('auditoria_caja').insert({
      local_id: localId,
      turno_id: (data as TurnoCaja).id,
      actor: cajeroLabel,
      accion: 'apertura_turno',
      detalle: `Turno abierto con monto inicial S/ ${montoInicial.toFixed(2)}`,
    })

    notify(`Turno abierto con S/ ${montoInicial.toFixed(2)}.`)
    await cargarTodo()
  }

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

    const turnoIdActual = turnoAbierto?.id ?? null
    if (!turnoIdActual) {
      notify('Abre un turno de caja antes de cobrar mesas.', 'error')
      return
    }

    const ids = pedidosMesa.map((p) => p.id)
    const metodoDb = mapMetodoPagoDb(metodoPago)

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

    const { data: cobradosTurno, error: cobradosError } = await supabase
      .from('pedidos')
      .select('total, metodo_pago')
      .eq('local_id', localId)
      .eq('turno_id', turnoIdActual)
      .eq('estado', 'cobrado')

    if (!cobradosError && cobradosTurno && turnoAbierto) {
      const totalVentasCobrado = cobradosTurno.reduce(
        (acc, p) => acc + Number(p.total || 0),
        0
      )
      const totalEfectivoCobrado = cobradosTurno
        .filter((p) => p.metodo_pago === 'efectivo')
        .reduce((acc, p) => acc + Number(p.total || 0), 0)

      const efectivoSistemaReal = Math.max(
        0,
        Number(turnoAbierto.monto_inicial || 0) +
          totalEfectivoCobrado -
          totalGastosTurno
      )

      const { error: turnoError } = await supabase
        .from('turnos_caja')
        .update({
          total_ventas: totalVentasCobrado,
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
      turno_id: turnoAbierto?.id ?? null,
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
    if (!localId || !turnoAbierto?.id) {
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
      turno_id: turnoAbierto.id,
      tipo,
      motivo: motivoLimpio,
      concepto: motivoLimpio,
      monto,
      registrado_por: cajeroLabel,
    })

    if (error) {
      notify('Error al registrar salida: ' + error.message, 'error')
      return
    }

    const nuevoTotalGastos = totalGastosTurno + monto
    const efectivoActual = Number(turnoSincronizado?.efectivo_sistema ?? 0)

    const { error: turnoError } = await supabase
      .from('turnos_caja')
      .update({
        total_gastos: nuevoTotalGastos,
        efectivo_sistema: Math.max(0, efectivoActual - monto),
      })
      .eq('id', turnoAbierto.id)
      .eq('local_id', localId)

    if (turnoError) {
      notify('Salida registrada, pero falló actualizar turno: ' + turnoError.message, 'error')
    }

    notify('Salida registrada.')
    await cargarTodo()
  }

  const handleSalir = async () => {
    try {
      sessionStorage.removeItem('caja_usuario')
      sessionStorage.removeItem('caja_token')
      sessionStorage.removeItem('caja_hora_ingreso')
      if (onSalir) {
        await onSalir()
        return
      }
      await supabase.auth.signOut()
    } finally {
      window.location.assign('/caja/acceso')
    }
  }

  const handleCerrarTurno = async () => {
    if (!turnoAbierto?.id || !localId) return

    const esperado = Number(turnoSincronizado?.efectivo_sistema ?? 0)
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
        total_gastos: totalGastosTurno,
      })
      .eq('id', turnoAbierto.id)
      .eq('local_id', localId)

    if (error) {
      notify('Error al cerrar turno: ' + error.message, 'error')
      throw error
    }

    await supabase.from('auditoria_caja').insert({
      local_id: localId,
      turno_id: turnoAbierto.id,
      actor: cajeroLabel,
      accion: 'cierre_turno',
      detalle: `Cierre confirmado con efectivo S/ ${esperado.toFixed(2)} y digital S/ ${digitalTurno.toFixed(2)}`,
    })

    notify('Turno cerrado. Cerrando sesión de caja...')
    await handleSalir()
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
      horaIngreso={horaIngreso}
      turno={turnoSincronizado}
      turnoAbierto={turnoAbierto}
      ultimoTurno={ultimoTurno}
      gastos={gastosTurno}
      mesas={mesas}
      pedidos={pedidos}
      productos={productos}
      combos={combos}
      onActualizar={cargarTodo}
      onAbrirTurno={handleAbrirTurno}
      onCerrarTurno={handleCerrarTurno}
      onSalir={handleSalir}
      onCobrarMesa={handleCobrarMesa}
      onAgregarExtra={handleAgregarExtra}
      onRegistrarGasto={handleRegistrarGasto}
      onNotify={notify}
    />
  )
}