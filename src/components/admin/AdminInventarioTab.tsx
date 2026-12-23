import { useState } from 'react'
import { AlertTriangle, Image as ImageIcon, Layers, Pencil, Search, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { subirImagen, eliminarImagenPorUrl } from '../../lib/storage'
import type { Insumo } from '../../types/database'

const CATEGORIAS_INSUMO = ['Consumibles', 'Bebidas', 'Utensilios', 'Limpieza', 'Empaques']

interface Props {
  insumos: Insumo[]
  localId: string
  onRefresh: () => void
  onNotify: (text: string, type?: 'success' | 'error') => void
}

interface FormInsumoState {
  nombre: string
  categoria: string
  unidad: string
  stock_actual: number
  stock_minimo: number
}

const ESTADO_INICIAL: FormInsumoState = {
  nombre: '',
  categoria: 'Consumibles',
  unidad: 'unidad',
  stock_actual: 10,
  stock_minimo: 4,
}

export default function AdminInventarioTab({ insumos, localId, onRefresh, onNotify }: Props) {
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas')
  const [busqueda, setBusqueda] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [imagenActual, setImagenActual] = useState<string | null>(null)
  const [form, setForm] = useState<FormInsumoState>(ESTADO_INICIAL)
  const [foto, setFoto] = useState<File | null>(null)
  const [inputKey, setInputKey] = useState(0)

  const filtrados = insumos.filter((i) => {
    const matchCat = categoriaFiltro === 'Todas' || i.categoria === categoriaFiltro
    const matchQ = i.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())
    return matchCat && matchQ
  })

  const resetFormulario = () => {
    setEditandoId(null)
    setImagenActual(null)
    setForm(ESTADO_INICIAL)
    setFoto(null)
    setInputKey((k) => k + 1)
  }

  const iniciarEdicion = (ins: Insumo) => {
    setEditandoId(ins.id)
    setImagenActual(ins.imagen_url ?? null)
    setForm({
      nombre: ins.nombre,
      categoria: ins.categoria || 'Consumibles',
      unidad: ins.unidad || 'unidad',
      stock_actual: Number(ins.stock_actual) || 0,
      stock_minimo: Number(ins.stock_minimo) || 0,
    })
    setFoto(null)
    setInputKey((k) => k + 1)
  }

  const guardarInsumo = async (e: React.FormEvent) => {
    e.preventDefault()
    const nombreLimpio = form.nombre.trim()
    if (!nombreLimpio) return

    setGuardando(true)
    try {
      if (editandoId) {
        let imagenUrl = imagenActual
        if (foto) {
          await eliminarImagenPorUrl(imagenActual)
          imagenUrl = await subirImagen(foto, 'insumos')
        }

        const { error } = await supabase
          .from('insumos')
          .update({
            nombre: nombreLimpio,
            categoria: form.categoria,
            unidad: form.unidad.trim() || 'unidad',
            stock_actual: Number(form.stock_actual) || 0,
            stock_minimo: Number(form.stock_minimo) || 0,
            imagen_url: imagenUrl,
          })
          .eq('id', editandoId)
          .eq('local_id', localId)

        if (error) {
          onNotify('Error al actualizar insumo: ' + error.message, 'error')
          return
        }

        resetFormulario()
        onNotify('Insumo actualizado.')
        onRefresh()
        return
      }

      const url = foto ? await subirImagen(foto, 'insumos') : null
      const { error } = await supabase.from('insumos').insert({
        nombre: nombreLimpio,
        categoria: form.categoria,
        unidad: form.unidad.trim() || 'unidad',
        stock_actual: Number(form.stock_actual) || 0,
        stock_minimo: Number(form.stock_minimo) || 0,
        local_id: localId,
        imagen_url: url,
      })

      if (error) {
        onNotify('Error al guardar insumo: ' + error.message, 'error')
        return
      }

      resetFormulario()
      onNotify('Insumo agregado al inventario.')
      onRefresh()
    } finally {
      setGuardando(false)
    }
  }

  const eliminarInsumo = async (ins: Insumo) => {
    const ok = window.confirm(`¿Eliminar "${ins.nombre}" del inventario?`)
    if (!ok) return

    const { error } = await supabase
      .from('insumos')
      .delete()
      .eq('id', ins.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al eliminar insumo: ' + error.message, 'error')
      return
    }

    if (ins.imagen_url) {
      await eliminarImagenPorUrl(ins.imagen_url)
    }
    if (editandoId === ins.id) {
      resetFormulario()
    }

    onNotify('Insumo eliminado.')
    onRefresh()
  }

  const cambiarFoto = async (ins: Insumo, file?: File) => {
    if (!file) return
    await eliminarImagenPorUrl(ins.imagen_url)
    const url = await subirImagen(file, 'insumos')
    const { error } = await supabase
      .from('insumos')
      .update({ imagen_url: url })
      .eq('id', ins.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al actualizar foto: ' + error.message, 'error')
      return
    }
    if (editandoId === ins.id) setImagenActual(url)
    onNotify('Foto actualizada.')
    onRefresh()
  }

  const quitarFoto = async (ins: Insumo) => {
    await eliminarImagenPorUrl(ins.imagen_url)
    const { error } = await supabase
      .from('insumos')
      .update({ imagen_url: null })
      .eq('id', ins.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al quitar foto: ' + error.message, 'error')
      return
    }
    if (editandoId === ins.id) setImagenActual(null)
    onNotify('Foto eliminada.')
    onRefresh()
  }

  const sumarStock = async (ins: Insumo, delta: number) => {
    const nuevoStock = Math.max(0, Number(ins.stock_actual) + delta)
    const { error } = await supabase
      .from('insumos')
      .update({ stock_actual: nuevoStock })
      .eq('id', ins.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al actualizar stock: ' + error.message, 'error')
      return
    }
    if (editandoId === ins.id) {
      setForm((prev) => ({ ...prev, stock_actual: nuevoStock }))
    }
    onNotify(`+${delta} stock agregado.`)
    onRefresh()
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">Inventario por Secciones</h2>
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {['Todas', ...CATEGORIAS_INSUMO].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaFiltro(cat)}
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  categoriaFiltro === cat ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar insumo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-3">
          {filtrados.map((ins) => {
            const bajo = Number(ins.stock_actual) <= Number(ins.stock_minimo)
            const enEdicion = editandoId === ins.id
            return (
              <div
                key={ins.id}
                className={`p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-3 ${
                  enEdicion
                    ? 'bg-blue-50/70 border-blue-300'
                    : bajo
                      ? 'bg-red-50 border-red-200'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                {ins.imagen_url ? (
                  <img
                    src={ins.imagen_url}
                    alt={ins.nombre}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-white border flex items-center justify-center text-slate-400 shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                    {bajo && <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
                    {ins.nombre}
                    <span className="text-[10px] bg-white border px-2 py-0.5 rounded-full text-slate-600">
                      {ins.categoria}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Stock: {ins.stock_actual} {ins.unidad} · Mín: {ins.stock_minimo}
                  </p>
                  <div className="flex gap-3 mt-1">
                    <label className="text-[11px] text-blue-600 hover:underline cursor-pointer">
                      {ins.imagen_url ? 'Cambiar foto' : '+ Foto'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void cambiarFoto(ins, e.target.files?.[0])}
                      />
                    </label>
                    {ins.imagen_url && (
                      <button
                        type="button"
                        onClick={() => void quitarFoto(ins)}
                        className="text-[11px] text-red-600 hover:underline"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void sumarStock(ins, 1)}
                    className="bg-white border px-2.5 py-1 rounded text-xs font-bold hover:bg-slate-100"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => void sumarStock(ins, 10)}
                    className="bg-blue-600 text-white px-2.5 py-1 rounded text-xs font-bold hover:bg-blue-700"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => iniciarEdicion(ins)}
                    className="bg-white border border-slate-300 text-slate-700 px-2 py-1 rounded text-xs font-semibold hover:bg-slate-100 flex items-center gap-1"
                    title="Editar insumo"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void eliminarInsumo(ins)}
                    className="bg-white border border-red-200 text-red-600 px-2 py-1 rounded text-xs font-semibold hover:bg-red-50 flex items-center gap-1"
                    title="Eliminar insumo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <form
        onSubmit={(e) => void guardarInsumo(e)}
        className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 h-fit"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">
            {editandoId ? 'Editar Insumo' : 'Nuevo Insumo'}
          </h2>
          {editandoId && (
            <button
              type="button"
              onClick={resetFormulario}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar
            </button>
          )}
        </div>

        <input
          type="text"
          placeholder="Nombre"
          value={form.nombre}
          onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
          required
        />
        <select
          value={form.categoria}
          onChange={(e) => setForm({ ...form, categoria: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
        >
          {CATEGORIAS_INSUMO.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Unidad"
          value={form.unidad}
          onChange={(e) => setForm({ ...form, unidad: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Stock inicial"
            value={form.stock_actual}
            onChange={(e) => setForm({ ...form, stock_actual: Number(e.target.value) })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Mínimo alerta"
            value={form.stock_minimo}
            onChange={(e) => setForm({ ...form, stock_minimo: Number(e.target.value) })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
          />
        </div>

        {editandoId && imagenActual && !foto && (
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600">
            <span className="truncate">Conservando foto actual</span>
            <button
              type="button"
              onClick={() => setImagenActual(null)}
              className="text-red-600 hover:underline shrink-0 ml-2"
            >
              Quitar al guardar
            </button>
          </div>
        )}

        <input
          key={inputKey}
          type="file"
          accept="image/*"
          onChange={(e) => setFoto(e.target.files?.[0] || null)}
          className="text-xs text-slate-600"
        />
        <button
          disabled={guardando}
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-sm"
        >
          {guardando
            ? 'Guardando...'
            : editandoId
              ? 'Guardar Cambios'
              : 'Guardar Insumo'}
        </button>
      </form>
    </div>
  )
}