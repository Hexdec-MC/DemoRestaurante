import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Layers, LogOut, ShieldCheck, Sparkles, Users, UtensilsCrossed } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTenant } from '../context/TenantContext'
import DashboardAnalytics from '../components/DashboardAnalytics'
import Toast, { type ToastMessage } from '../components/Toast'
import QrMesaModal from '../components/QrMesaModal'
import AdminConfigLocalCard from '../components/admin/AdminConfigLocalCard'
import AdminInventarioTab from '../components/admin/AdminInventarioTab'
import type { GastoCajaRow, MesaRow, TurnoCaja } from '../types/database'
import AdminCombosTab from '../components/admin/AdminCombosTab'
import AdminCajerosTab, { type AuditoriaRow, type CajeroConToken, type RetiroGerenciaRow } from '../components/admin/AdminCajerosTab'
import type { Combo, Insumo, Pedido, Producto } from '../types/database'
import AdminCartaTab from '../components/admin/AdminCartaTab'
import { Download } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'


export default function AdminPanel() {
  const { local, cerrarSesion, actualizarConfigLocal } = useTenant()
  const [tab, setTab] = useState<'resumen' | 'inventario' | 'carta' | 'combos' | 'cajeros'>('resumen')
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [qrOpen, setQrOpen] = useState(false)

  const { puedeInstalar, instalar } = useInstallPrompt()

  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [productos, setProductos] = useState<(Producto & { descripcion?: string | null })[]>([])
  const [combos, setCombos] = useState<(Combo & { imagen_url?: string | null })[]>([])
  const [turnos, setTurnos] = useState<TurnoCaja[]>([])
  const [pedidosCobrados, setPedidosCobrados] = useState<Pedido[]>([])
  const [gastosCaja, setGastosCaja] = useState<GastoCajaRow[]>([])
  const [cajeros, setCajeros] = useState<CajeroConToken[]>([])
  const [mesas, setMesas] = useState<MesaRow[]>([])
  const [retiros, setRetiros] = useState<RetiroGerenciaRow[]>([])
  const [auditoria, setAuditoria] = useState<AuditoriaRow[]>([])

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, type })
  }, [])

  const cargarTodo = useCallback(async () => {
    if (!local) return

    const [
      { data: ins },
      { data: prods },
      { data: cmbs },
      { data: trns },
      { data: peds },
      { data: gsts },
      { data: cjrs },
      { data: ms },
      { data: rts },
      { data: aud },
    ] = await Promise.all([
      supabase.from('insumos').select('*').eq('local_id', local.id).order('categoria').order('nombre'),
      supabase.from('productos').select('*').eq('local_id', local.id).order('categoria').order('nombre'),
      supabase.from('combos').select('*').eq('local_id', local.id).order('created_at', { ascending: false }),
      supabase.from('turnos_caja').select('*').eq('local_id', local.id).order('fecha_apertura', { ascending: false }).limit(20),
      supabase.from('pedidos').select('*').eq('local_id', local.id).eq('estado', 'cobrado').order('created_at', { ascending: false }).limit(500),
      supabase.from('gastos_caja').select('*').eq('local_id', local.id).order('created_at', { ascending: false }).limit(200),
      supabase.from('usuarios_caja').select('*').eq('local_id', local.id).order('created_at', { ascending: false }),
      supabase.from('mesas').select('*').eq('local_id', local.id).order('orden').order('numero'),
      supabase.from('retiros_gerencia').select('*').eq('local_id', local.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('auditoria_caja').select('*').eq('local_id', local.id).order('created_at', { ascending: false }).limit(50),
    ])

    if (ins) setInsumos(ins as Insumo[])
    if (prods) setProductos(prods as (Producto & { descripcion?: string | null })[])
    if (cmbs) setCombos(cmbs as (Combo & { imagen_url?: string | null })[])
    if (trns) setTurnos(trns as TurnoCaja[])
    if (peds) setPedidosCobrados(peds as Pedido[])
    if (gsts) setGastosCaja(gsts as GastoCajaRow[])
    if (cjrs) setCajeros(cjrs as CajeroConToken[])
    if (ms) setMesas(ms as MesaRow[])
    if (rts) setRetiros(rts as RetiroGerenciaRow[])
    if (aud) setAuditoria(aud as AuditoriaRow[])
  }, [local])

  useEffect(() => {
    if (local?.id) {
      void cargarTodo()
    }
  }, [local?.id, cargarTodo])
  
  const turnoAbierto = useMemo(
    () => turnos.find((t) => t.estado === 'abierto') ?? null,
    [turnos]
  )

  if (!local) return null

  const insumosBajos = insumos.filter((i) => Number(i.stock_actual) <= Number(i.stock_minimo)).length

  const navItems = [
    { id: 'resumen', label: 'Estadísticas', icon: BarChart3 },
    { id: 'inventario', label: `Inventario (${insumosBajos})`, icon: Layers },
    { id: 'carta', label: 'Carta y QR', icon: UtensilsCrossed },
    { id: 'combos', label: `Combos (${combos.length})`, icon: Sparkles },
    { id: 'cajeros', label: `Cajas (${cajeros.length})`, icon: Users },
  ] as const

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex flex-col lg:flex-row">
      <Toast toast={toast} onClose={() => setToast(null)} />
      <QrMesaModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        nombreRestaurante={local.nombre}
        slugRestaurante={local.slug}
      />

      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <ShieldCheck className="text-blue-600 w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-extrabold text-base text-slate-900 leading-tight truncate">{local.nombre}</h1>
              <p className="text-[11px] text-slate-500">Panel Gerente</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                    active ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-2">
          {puedeInstalar && (
            <button
              type="button"
              onClick={() => void instalar()}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700"
            >
              <Download className="w-4 h-4" /> Instalar App
            </button>
          )}
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
          >
            <LogOut className="w-4 h-4" /> Salir
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-16 space-y-6">
        <header className="bg-white border border-slate-200 px-5 py-3.5 rounded-2xl flex justify-between items-center shadow-xs lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="text-blue-600 w-6 h-6 shrink-0" />
            <h1 className="font-bold text-base text-slate-900 truncate">{local.nombre}</h1>
          </div>
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="text-slate-700 text-xs flex items-center gap-1 bg-slate-100 px-3 py-2 rounded-lg font-medium"
          >
            <LogOut className="w-4 h-4" /> Salir
          </button>
        </header>

        <div className="flex lg:hidden gap-2 overflow-x-auto pb-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap ${
                tab === item.id ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'resumen' && (
          <div className="space-y-5">
            <AdminConfigLocalCard
              whatsappActual={local.whatsapp_local}
              metaActual={Number(local.meta_diaria ?? 500)}
              onGuardar={actualizarConfigLocal}
              onNotify={notify}
            />
            <DashboardAnalytics
              nombreLocal={local.nombre}
              metaDiaria={Number(local.meta_diaria ?? 0)}
              turnoAbierto={turnoAbierto}
              turnos={turnos}
              pedidos={pedidosCobrados}
              gastos={gastosCaja}
              onNotify={notify}
            />
          </div>
        )}

        {tab === 'inventario' && (
          <AdminInventarioTab
            insumos={insumos}
            localId={local.id}
            onRefresh={() => void cargarTodo()}
            onNotify={notify}
          />
        )}

        {tab === 'carta' && (
          <AdminCartaTab
            productos={productos}
            insumos={insumos}
            mesas={mesas}
            localId={local.id}
            onOpenQr={() => setQrOpen(true)}
            onRefresh={() => void cargarTodo()}
            onNotify={notify}
          />
        )}

        {tab === 'combos' && (
          <AdminCombosTab
            combos={combos}
            productos={productos}
            localId={local.id}
            onRefresh={() => void cargarTodo()}
            onNotify={notify}
          />
        )}

        {tab === 'cajeros' && (
          <AdminCajerosTab
            localId={local.id}
            cajeros={cajeros}
            turnos={turnos}
            retiros={retiros}
            auditoria={auditoria}
            onRefresh={() => void cargarTodo()}
            onNotify={notify}
          />
        )}
      </div>
    </div>
  )
}