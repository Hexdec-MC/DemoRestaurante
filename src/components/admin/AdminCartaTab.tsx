import { useState } from 'react'
import { Image as ImageIcon, Pencil, QrCode, Trash2, UtensilsCrossed, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { subirImagen, eliminarImagenPorUrl } from '../../lib/storage'
import type { Insumo, MesaRow, Producto } from '../../types/database'

export type { MesaRow }

type ProductoCarta = Producto & { descripcion?: string | null; stock_disponible?: number | null }

interface Props {
  productos: ProductoCarta[]
  insumos: Insumo[]
  mesas: MesaRow[]
  localId: string
  onOpenQr: () => void
  onRefresh: () => void | Promise<void>
  onNotify: (text: string, type?: 'success' | 'error') => void
}

interface FormProductoState {
  nombre: string
  precio: string
  categoria: string
  descripcion: string
  insumo_id: string
  cantidad_descuento: string
  activo: boolean
}

const ESTADO_INICIAL: FormProductoState = {
  nombre: '',
  precio: '',
  categoria: 'Pollos',
  descripcion: '',
  insumo_id: '',
  cantidad_descuento: '0',
  activo: true,
}

export default function AdminCartaTab({
  productos,
  insumos,
  localId,
  onOpenQr,
  onRefresh,
  onNotify,
}: Props) {
  const [busqueda, setBusqueda] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [imagenActual, setImagenActual] = useState<string | null>(null)
  const [form, setForm] = useState<FormProductoState>(ESTADO_INICIAL)
  const [foto, setFoto] = useState<File | null>(null)
  const [inputKey, setInputKey] = useState(0)

  const filtrados = productos.filter((p) => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return p.nombre.toLowerCase().includes(q) || (p.categoria || '').toLowerCase().includes(q)
  })

  const resetFormulario = () => {
    setEditandoId(null)
    setImagenActual(null)
    setForm(ESTADO_INICIAL)
    setFoto(null)
    setInputKey((k) => k + 1)
  }

  const iniciarEdicion = (producto: ProductoCarta) => {
    setEditandoId(producto.id)
    setImagenActual(producto.imagen_url ?? null)
    setForm({
      nombre: producto.nombre,
      precio: String(producto.precio ?? ''),
      categoria: producto.categoria || 'Pollos',
      descripcion: producto.descripcion || '',
      insumo_id: producto.insumo_id || '',
      cantidad_descuento: String(producto.cantidad_descuento ?? 0),
      activo: producto.activo !== false,
    })
    setFoto(null)
    setInputKey((k) => k + 1)
  }

  const guardarProducto = async (e: React.FormEvent) => {
    e.preventDefault()
    const nombreLimpio = form.nombre.trim()
    if (!nombreLimpio) return

    setGuardando(true)
    try {
      const payloadBase = {
        nombre: nombreLimpio,
        precio: Number(form.precio) || 0,
        categoria: form.categoria.trim() || 'General',
        descripcion: form.descripcion.trim() || null,
        insumo_id: form.insumo_id || null,
        cantidad_descuento: Number(form.cantidad_descuento) || 0,
        activo: form.activo,
        }

      if (editandoId) {
        let imagenUrl = imagenActual
        if (foto) {
          await eliminarImagenPorUrl(imagenActual)
          imagenUrl = await subirImagen(foto, 'productos')
        }

        const { error } = await supabase
          .from('productos')
          .update({ ...payloadBase, imagen_url: imagenUrl })
          .eq('id', editandoId)
          .eq('local_id', localId)

        if (error) {
          onNotify('Error al actualizar plato: ' + error.message, 'error')
          return
        }

        resetFormulario()
        onNotify('Plato actualizado.')
        await onRefresh()
        return
      }

      const url = foto ? await subirImagen(foto, 'productos') : null
      const { error } = await supabase.from('productos').insert({
        ...payloadBase,
        local_id: localId,
        imagen_url: url,
      })

      if (error) {
        onNotify('Error al publicar plato: ' + error.message, 'error')
        return
      }

      resetFormulario()
      onNotify('Plato publicado.')
      await onRefresh()
    } finally {
      setGuardando(false)
    }
  }

  const eliminarProducto = async (producto: ProductoCarta) => {
    const ok = window.confirm(`¿Eliminar "${producto.nombre}" de la carta?`)
    if (!ok) return

    const { error } = await supabase
      .from('productos')
      .delete()
      .eq('id', producto.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al eliminar plato: ' + error.message, 'error')
      return
    }

    if (producto.imagen_url) {
      await eliminarImagenPorUrl(producto.imagen_url)
    }
    if (editandoId === producto.id) {
      resetFormulario()
    }

    onNotify('Plato eliminado.')
    await onRefresh()
  }

  const toggleActivo = async (producto: ProductoCarta) => {
    const siguiente = !(producto.activo !== false)
    const { error } = await supabase
      .from('productos')
      .update({ activo: siguiente })
      .eq('id', producto.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al cambiar estado: ' + error.message, 'error')
      return
    }
    if (editandoId === producto.id) {
      setForm((prev) => ({ ...prev, activo: siguiente }))
    }
    onNotify(siguiente ? 'Plato activado.' : 'Plato marcado como agotado.')
    await onRefresh()
  }

  const cambiarFoto = async (producto: ProductoCarta, file?: File) => {
    if (!file) return
    await eliminarImagenPorUrl(producto.imagen_url)
    const url = await subirImagen(file, 'productos')
    const { error } = await supabase
      .from('productos')
      .update({ imagen_url: url })
      .eq('id', producto.id)
      .eq('local_id', localId)

    if (error) {
      onNotify('Error al subir foto: ' + error.message, 'error')
      return
    }
    if (editandoId === producto.id) setImagenActual(url)
    onNotify('Foto actualizada.')
    await onRefresh()
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">Platos Publicados</h2>
          </div>
          <button
            type="button"
            onClick={onOpenQr}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5"
          >
            <QrCode className="w-4 h-4" />
            QR de Mesas
          </button>
        </div>

        <input
          type="text"
          placeholder="Buscar plato o categoría..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
        />

        <div className="space-y-3">
          {filtrados.map((producto) => {
            const activo = producto.activo !== false
            const enEdicion = editandoId === producto.id

            return (
              <div
                key={producto.id}
                className={`p-3.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 ${
                  enEdicion ? 'bg-blue-50/70 border-blue-300' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {producto.imagen_url ? (
                    <img
                      src={producto.imagen_url}
                      alt={producto.nombre}
                      className="w-14 h-14 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-white border flex items-center justify-center text-slate-400 shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">{producto.nombre}</p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activo
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {activo ? 'Activo' : 'Agotado'}
                      </span>
                      <span className="text-xs text-slate-500">
                        S/ {Number(producto.precio || 0).toFixed(2)}
                      </span>
                    </div>
                    {producto.descripcion && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{producto.descripcion}</p>
                    )}

                    <label className="inline-block text-[11px] text-blue-600 hover:underline cursor-pointer mt-1.5">
                      {producto.imagen_url ? 'Cambiar foto' : '+ Subir foto'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void cambiarFoto(producto, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleActivo(producto)}
                    className="bg-white border border-slate-300 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-slate-100"
                  >
                    {activo ? 'Marcar agotado' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => iniciarEdicion(producto)}
                    className="bg-white border border-slate-300 text-slate-700 text-xs font-semibold px-2.5 py-1.5 rounded-xl hover:bg-slate-100 flex items-center gap-1"
                    title="Editar plato"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void eliminarProducto(producto)}
                    className="bg-white border border-red-200 text-red-600 text-xs font-semibold px-2.5 py-1.5 rounded-xl hover:bg-red-50 flex items-center gap-1"
                    title="Eliminar plato"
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
        onSubmit={(e) => void guardarProducto(e)}
        className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 h-fit"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">
            {editandoId ? 'Editar Plato' : 'Agregar Plato'}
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

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            step="0.01"
            placeholder="Precio S/"
            value={form.precio}
            onChange={(e) => setForm({ ...form, precio: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
            required
          />
          <input
            type="text"
            placeholder="Categoría"
            value={form.categoria}
            onChange={(e) => setForm({ ...form, categoria: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <input
          type="text"
          placeholder="Descripción corta (opcional)"
          value={form.descripcion}
          onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
        />

        <select
          value={form.insumo_id}
          onChange={(e) => setForm({ ...form, insumo_id: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
        >
          <option value="">-- No descontar insumo --</option>
          {insumos.map((ins) => (
            <option key={ins.id} value={ins.id}>
              {ins.nombre} ({ins.unidad})
            </option>
          ))}
        </select>

        <input
          type="number"
          step="0.01"
          placeholder="Cantidad a descontar del insumo"
          value={form.cantidad_descuento}
          onChange={(e) => setForm({ ...form, cantidad_descuento: e.target.value })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
        />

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
              : 'Publicar Plato'}
        </button>
      </form>
    </div>
  )
}