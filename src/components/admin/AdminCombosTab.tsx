import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { subirImagen } from '../../lib/storage'
import ComboCard from '../ComboCard'
import type { Combo, ComboItem, Producto } from '../../types/database'

interface Props {
  combos: (Combo & { imagen_url?: string | null })[]
  productos: Producto[]
  localId: string
  onRefresh: () => void
  onNotify: (text: string, type?: 'success' | 'error') => void
}

export default function AdminCombosTab({ combos, productos, localId, onRefresh, onNotify }: Props) {
  const [nuevoCombo, setNuevoCombo] = useState({ nombre: '', precio_combo: '', items_combo: [] as ComboItem[] })
  const [fotoCombo, setFotoCombo] = useState<File | null>(null)
  const [prodSeleccionado, setProdSeleccionado] = useState<string>(productos[0]?.id || '')
  const [cantidad, setCantidad] = useState(1)
  const [subiendo, setSubiendo] = useState(false)

  const productosPorCategoria = useMemo(() => {
    return productos.reduce((acc: Record<string, Producto[]>, p) => {
      const cat = p.categoria || 'General'
      if (!acc[cat]) acc[cat] = []
      acc[cat].push(p)
      return acc
    }, {})
  }, [productos])

  const precioNormal = useMemo(() => {
    return nuevoCombo.items_combo.reduce((acc, item) => {
      const prod = productos.find((p) => p.id === item.producto_id)
      return acc + (prod ? Number(prod.precio) * item.cantidad : 0)
    }, 0)
  }, [nuevoCombo.items_combo, productos])

  const ahorro = Math.max(0, precioNormal - (Number(nuevoCombo.precio_combo) || 0))
  const pct = precioNormal > 0 ? (ahorro / precioNormal) * 100 : 0

  const agregarItem = () => {
    const id = prodSeleccionado || productos[0]?.id
    if (!id || cantidad < 1) return
    setNuevoCombo((prev) => {
      const existe = prev.items_combo.find((i) => i.producto_id === id)
      const items = existe
        ? prev.items_combo.map((i) => (i.producto_id === id ? { ...i, cantidad: i.cantidad + cantidad } : i))
        : [...prev.items_combo, { producto_id: id, cantidad }]
      return { ...prev, items_combo: items }
    })
    setCantidad(1)
  }

  const crearCombo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nuevoCombo.nombre.trim() || !nuevoCombo.precio_combo || nuevoCombo.items_combo.length === 0) {
      return onNotify('Completa nombre, precio y al menos 1 producto.', 'error')
    }
    setSubiendo(true)
    const urlCombo = fotoCombo ? await subirImagen(fotoCombo, 'productos') : null
    const { error } = await supabase.from('combos').insert({
      local_id: localId,
      nombre: nuevoCombo.nombre.trim(),
      precio_combo: Number(nuevoCombo.precio_combo),
      productos_ids: nuevoCombo.items_combo.map((i) => i.producto_id),
      items_combo: nuevoCombo.items_combo,
      imagen_url: urlCombo,
      activo: true
    })
    setSubiendo(false)
    if (error) return onNotify('Error al guardar combo: ' + error.message, 'error')
    setNuevoCombo({ nombre: '', precio_combo: '', items_combo: [] })
    setFotoCombo(null)
    onNotify('Combo creado y publicado.')
    onRefresh()
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
        {combos.map((c) => (
          <ComboCard
            key={c.id}
            combo={c}
            productos={productos}
            variant="admin"
            onEliminar={async (id) => {
              await supabase.from('combos').delete().eq('id', id)
              onNotify('Combo eliminado.')
              onRefresh()
            }}
          />
        ))}
      </div>

      <form onSubmit={crearCombo} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 h-fit">
        <h2 className="font-bold text-slate-900">Crear Combo por Categoría</h2>
        <input type="text" placeholder="Ej: Familiar 2 Pollos" value={nuevoCombo.nombre} onChange={(e) => setNuevoCombo({ ...nuevoCombo, nombre: e.target.value })} className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm" required />
        <div className="flex gap-2">
          <select value={prodSeleccionado || productos[0]?.id || ''} onChange={(e) => setProdSeleccionado(e.target.value)} className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-2 py-2 text-xs">
            {Object.entries(productosPorCategoria).map(([cat, prods]) => (
              <optgroup key={cat} label={cat}>
                {prods.map((p) => <option key={p.id} value={p.id}>{p.nombre} (S/ {Number(p.precio).toFixed(2)})</option>)}
              </optgroup>
            ))}
          </select>
          <input type="number" min={1} value={cantidad} onChange={(e) => setCantidad(Math.max(1, Number(e.target.value)))} className="w-16 bg-slate-50 border border-slate-300 rounded-lg px-2 py-2 text-xs text-center" />
          <button type="button" onClick={agregarItem} className="bg-slate-800 text-white px-3 rounded-lg text-xs font-bold flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>

        <div className="space-y-1.5">
          {nuevoCombo.items_combo.map((item) => {
            const p = productos.find((prod) => prod.id === item.producto_id)
            return (
              <div key={item.producto_id} className="bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg flex items-center justify-between text-xs">
                <span>{item.cantidad}x {p?.nombre || item.producto_id}</span>
                <button type="button" onClick={() => setNuevoCombo((prev) => ({ ...prev, items_combo: prev.items_combo.filter((x) => x.producto_id !== item.producto_id) }))} className="text-red-600 font-medium">
                  Quitar
                </button>
              </div>
            )
          })}
        </div>

        {precioNormal > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
            <div className="flex justify-between text-blue-900"><span>Costo por separado:</span><span className="font-bold">S/ {precioNormal.toFixed(2)}</span></div>
            {Number(nuevoCombo.precio_combo) > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold"><span>Simulador ahorro:</span><span>S/ {ahorro.toFixed(2)} ({pct.toFixed(0)}% dto.)</span></div>
            )}
          </div>
        )}

        <input type="number" step="0.10" placeholder="Precio Oferta (S/)" value={nuevoCombo.precio_combo} onChange={(e) => setNuevoCombo({ ...nuevoCombo, precio_combo: e.target.value })} className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm" required />
        <label className="block text-xs font-semibold text-slate-700">
          Imagen del combo (PNG sin fondo ideal)
          <input type="file" accept="image/png,image/*" onChange={(e) => setFotoCombo(e.target.files?.[0] || null)} className="mt-1 block text-xs text-slate-600" />
        </label>
        <button disabled={subiendo} type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm">
          {subiendo ? 'Guardando...' : 'Guardar Combo'}
        </button>
      </form>
    </div>
  )
}