import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Bike, Flame, ShoppingBag, ShoppingCart, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import MenuCombosSection from '../components/menu/MenuCombosSection'
import MenuProductoCard, { type ProductoMenu } from '../components/menu/MenuProductoCard'
import MenuDetalleModal from '../components/menu/MenuDetalleModal'
import MenuCarritoDrawer from '../components/menu/MenuCarritoDrawer'
import type { Combo, ItemCarrito } from '../types/database'

interface LocalPublico {
  id: string
  nombre: string
  slug: string
  whatsapp_local: string | null
}

const normalizarCuentaMesa = (mesaParam: string) => {
  const limpio = mesaParam.trim()
  if (!limpio) return { etiqueta: 'QR General', clave: 'qr-general' }
  const m = limpio.match(/^(?:mesa\s*)?(\d+)$/i)
  return m
    ? { etiqueta: `Mesa ${m[1]}`, clave: `mesa-${m[1]}` }
    : { etiqueta: limpio, clave: `ref-${limpio.toLowerCase()}` }
}

const normalizarWhatsapp = (raw?: string | null): string => {
  const digits = (raw || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.length === 9 ? `51${digits}` : digits
}

export default function MenuCliente() {
  const { slug } = useParams<{ slug?: string }>()
  const [searchParams] = useSearchParams()
  const mesaParam = (searchParams.get('mesa') || '').trim()
  const localIdParam = (searchParams.get('local') || '').trim()
  const cuentaMesa = useMemo(() => normalizarCuentaMesa(mesaParam), [mesaParam])

  const [local, setLocal] = useState<LocalPublico | null>(null)
  const [localNoEncontrado, setLocalNoEncontrado] = useState(false)
  const [productos, setProductos] = useState<ProductoMenu[]>([])
  const [combos, setCombos] = useState<(Combo & { imagen_url?: string | null })[]>([])
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const [categoriaActiva, setCategoriaActiva] = useState('Todos')
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [indiceDetalle, setIndiceDetalle] = useState<number | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let cancelado = false

    async function cargarCarta() {
      setLocalNoEncontrado(false)

      if (!slug && !localIdParam) {
        setLocal(null)
        setProductos([])
        setCombos([])
        setLocalNoEncontrado(true)
        return
      }

      let localQuery = supabase
        .from('locales')
        .select('id, nombre, slug, whatsapp_local')

      if (slug) localQuery = localQuery.eq('slug', slug)
      else localQuery = localQuery.eq('id', localIdParam)

      const { data: localData, error: localError } = await localQuery
        .limit(1)
        .maybeSingle()

      if (cancelado) return

      if (localError || !localData) {
        setLocal(null)
        setProductos([])
        setCombos([])
        setLocalNoEncontrado(true)
        return
      }

      const tenant = localData as LocalPublico
      setLocal(tenant)

      const [{ data: prods }, { data: cmbs }] = await Promise.all([
        supabase
          .from('productos')
          .select('*')
          .eq('activo', true)
          .eq('local_id', tenant.id)
          .order('categoria')
          .order('nombre'),
        supabase
          .from('combos')
          .select('*')
          .eq('activo', true)
          .eq('local_id', tenant.id),
      ])

      if (cancelado) return
      if (prods) setProductos(prods)
      if (cmbs) setCombos(cmbs)
    }

    void cargarCarta()
    return () => {
      cancelado = true
    }
  }, [slug, localIdParam])

  const categorias = ['Todos', ...Array.from(new Set(productos.map((p) => p.categoria)))]
  const productosFiltrados =
    categoriaActiva === 'Todos'
      ? productos
      : productos.filter((p) => p.categoria === categoriaActiva)

  useEffect(() => {
    if (indiceDetalle === null || productosFiltrados.length === 0) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndiceDetalle(null)
      if (e.key === 'ArrowRight') {
        setIndiceDetalle((p) => (p === null ? null : (p + 1) % productosFiltrados.length))
      }
      if (e.key === 'ArrowLeft') {
        setIndiceDetalle((p) =>
          p === null ? null : (p - 1 + productosFiltrados.length) % productosFiltrados.length
        )
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [indiceDetalle, productosFiltrados.length])

  const agregarAlCarrito = (producto: ProductoMenu) => {
    setCarrito((prev) => {
      const existe = prev.find((i) => i.id === producto.id && !i.esCombo)
      return existe
        ? prev.map((i) =>
            i.id === producto.id && !i.esCombo ? { ...i, cantidad: i.cantidad + 1 } : i
          )
        : [
            ...prev,
            {
              id: producto.id,
              nombre: producto.nombre,
              precio: Number(producto.precio),
              cantidad: 1,
              imagen_url: producto.imagen_url,
            },
          ]
    })
  }

  const agregarComboDirecto = (combo: Combo) => {
    setCarrito((prev) => {
      const existe = prev.find((i) => i.id === combo.id && i.esCombo)
      return existe
        ? prev.map((i) =>
            i.id === combo.id && i.esCombo ? { ...i, cantidad: i.cantidad + 1 } : i
          )
        : [
            ...prev,
            {
              id: combo.id,
              nombre: combo.nombre,
              precio: Number(combo.precio_combo),
              cantidad: 1,
              esCombo: true,
              items_combo: combo.items_combo,
            },
          ]
    })
  }

  const sumarItem = (item: ItemCarrito) => {
    if (item.esCombo) {
      const cmb = combos.find((c) => c.id === item.id)
      if (cmb) agregarComboDirecto(cmb)
    } else {
      const prod = productos.find((p) => p.id === item.id)
      if (prod) agregarAlCarrito(prod)
    }
  }

  const restarItem = (item: ItemCarrito) => {
    setCarrito((prev) =>
      prev
        .map((i) =>
          i.id === item.id && Boolean(i.esCombo) === Boolean(item.esCombo)
            ? { ...i, cantidad: i.cantidad - 1 }
            : i
        )
        .filter((i) => i.cantidad > 0)
    )
  }

  const eliminarItem = (item: ItemCarrito) => {
    setCarrito((prev) =>
      prev.filter((i) => !(i.id === item.id && Boolean(i.esCombo) === Boolean(item.esCombo)))
    )
  }

  const comboSugerido = combos.find((combo) => {
    const items = combo.items_combo || []
    if (items.length === 0) return false
    const tieneTodos = items.every((req) => {
      const enCarrito = carrito.find((i) => i.id === req.producto_id && !i.esCombo)
      return enCarrito && enCarrito.cantidad >= req.cantidad
    })
    if (!tieneTodos) return false
    const separado = items.reduce((acc, req) => {
      const enCarrito = carrito.find((i) => i.id === req.producto_id && !i.esCombo)
      return acc + (enCarrito ? enCarrito.precio * req.cantidad : 0)
    }, 0)
    return separado > Number(combo.precio_combo)
  })

  const ahorroCombo = comboSugerido
    ? (comboSugerido.items_combo || []).reduce((acc, req) => {
        const enCarrito = carrito.find((i) => i.id === req.producto_id && !i.esCombo)
        return acc + (enCarrito ? enCarrito.precio * req.cantidad : 0)
      }, 0) - Number(comboSugerido.precio_combo)
    : 0

  const aplicarCombo = (combo: Combo) => {
    setCarrito((prev) => {
      let next = [...prev]
      ;(combo.items_combo || []).forEach((req) => {
        next = next
          .map((i) =>
            i.id === req.producto_id && !i.esCombo
              ? { ...i, cantidad: i.cantidad - req.cantidad }
              : i
          )
          .filter((i) => i.cantidad > 0)
      })
      const existe = next.find((i) => i.id === combo.id && i.esCombo)
      return existe
        ? next.map((i) =>
            i.id === combo.id && i.esCombo ? { ...i, cantidad: i.cantidad + 1 } : i
          )
        : [
            ...next,
            {
              id: combo.id,
              nombre: combo.nombre,
              precio: Number(combo.precio_combo),
              cantidad: 1,
              esCombo: true,
              items_combo: combo.items_combo,
            },
          ]
    })
  }

  const totalItems = carrito.reduce((acc, i) => acc + i.cantidad, 0)
  const total = carrito.reduce((acc, i) => acc + i.precio * i.cantidad, 0)
  const waDestino = useMemo(
    () => normalizarWhatsapp(local?.whatsapp_local),
    [local?.whatsapp_local]
  )

  const enviarPedido = async () => {
    if (carrito.length === 0) return
    setEnviando(true)

    const itemsDesglosados: { id: string; nombre: string; cantidad: number; precio: number }[] = []
    carrito.forEach((item) => {
      if (item.esCombo && item.items_combo) {
        item.items_combo.forEach((req, idx) => {
          const prod = productos.find((p) => p.id === req.producto_id)
          if (prod) {
            itemsDesglosados.push({
              id: prod.id,
              nombre: `${prod.nombre} (${item.nombre})`,
              cantidad: item.cantidad * req.cantidad,
              precio: idx === 0 ? item.precio : 0,
            })
          }
        })
      } else {
        itemsDesglosados.push({
          id: item.id,
          nombre: item.nombre,
          cantidad: item.cantidad,
          precio: item.precio,
        })
      }
    })

    const { error } = await supabase.from('pedidos').insert({
      local_id: local?.id || null,
      mesa_o_cliente: cuentaMesa.etiqueta,
      cuenta_clave: cuentaMesa.clave,
      tipo_cuenta: 'principal',
      items: itemsDesglosados,
      total,
      metodo_pago: 'pendiente',
      origen: 'qr_cliente',
      estado: 'pendiente',
    })

    setEnviando(false)
    if (error) return alert('Error: ' + error.message)

    const detalleTexto = carrito
      .map((i) => `• ${i.cantidad}x ${i.nombre} (S/ ${(i.precio * i.cantidad).toFixed(2)})`)
      .join('%0A')
    const mensaje = `*NUEVO PEDIDO - ${cuentaMesa.etiqueta.toUpperCase()}*%0A%0A${detalleTexto}%0A%0A*TOTAL: S/ ${total.toFixed(2)}*`

    setCarrito([])
    setCarritoAbierto(false)

    if (waDestino) {
      window.open(
        `https://wa.me/${waDestino}?text=${mensaje}`,
        '_blank',
        'noopener,noreferrer'
      )
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-zinc-100 pb-36">
      <header className="bg-[#121216]/95 backdrop-blur border-b border-zinc-800/80 px-4 py-3.5 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg text-white truncate">
                {local?.nombre || 'Carta Digital'}
              </h1>
              <p className="text-[11px] text-zinc-400 hidden sm:block">
                Toca "i" en un plato para ver su detalle
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="bg-amber-500/15 text-amber-300 border border-amber-500/40 text-xs font-bold px-3 py-1 rounded-full">
              {cuentaMesa.etiqueta}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 bg-zinc-900 text-zinc-500 border border-zinc-800 text-xs font-semibold px-3 py-1 rounded-full">
              <Bike className="w-3.5 h-3.5" /> Delivery pronto
            </span>
            <button
              type="button"
              onClick={() => setCarritoAbierto(true)}
              className="relative bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Carrito</span>
              {totalItems > 0 && (
                <span className="bg-zinc-950 text-amber-400 text-[11px] font-black px-1.5 py-0.5 rounded-full">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-7">
        {localNoEncontrado ? (
          <div className="rounded-3xl bg-[#141418] border border-zinc-800 p-8 text-center space-y-2">
            <h2 className="text-xl font-bold text-white">Local no encontrado</h2>
            <p className="text-sm text-zinc-400">
              Verifica que el enlace QR incluya el slug del restaurante (ej. <code>/r/tu-local?mesa=1</code>).
            </p>
          </div>
        ) : (
          <>
            <section className="rounded-3xl bg-gradient-to-br from-[#1B150E] via-[#141418] to-[#0E0E11] border border-amber-500/25 p-5 sm:p-7">
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold text-amber-400">
                <Flame className="w-3.5 h-3.5" /> Lo mejor de la Casa
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
                Pide desde tu mesa en segundos
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                Los mejores platos de la casa, listos para ti. Agrega al carrito y envía tu pedido al instante.
              </p>
            </section>

            <MenuCombosSection
              combos={combos}
              productos={productos}
              carrito={carrito}
              onAgregarCombo={agregarComboDirecto}
            />

            <div className="flex gap-2 overflow-x-auto pb-1">
              {categorias.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoriaActiva(cat)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition ${
                    categoriaActiva === cat
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-[#141418] text-zinc-300 border border-zinc-800 hover:border-amber-500/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {productosFiltrados.map((prod, idx) => (
                <MenuProductoCard
                  key={prod.id}
                  producto={prod}
                  enCarrito={carrito.find((i) => i.id === prod.id && !i.esCombo)}
                  onAgregar={agregarAlCarrito}
                  onQuitar={(id) =>
                    restarItem({ id, nombre: '', precio: 0, cantidad: 1, esCombo: false })
                  }
                  onVerDetalle={() => setIndiceDetalle(idx)}
                />
              ))}
            </section>
          </>
        )}
      </main>

      {totalItems > 0 && !carritoAbierto && (
        <div className="fixed bottom-0 inset-x-0 bg-[#121216]/95 backdrop-blur border-t border-zinc-800 p-4 shadow-2xl space-y-2.5 z-20">
          {comboSugerido && ahorroCombo > 0 && (
            <div className="max-w-6xl mx-auto bg-gradient-to-r from-amber-500 to-orange-600 p-2.5 rounded-xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-zinc-950 shrink-0" />
                <p className="text-xs font-extrabold text-zinc-950">
                  ¡Ahorra S/ {ahorroCombo.toFixed(2)}! Cambia a {comboSugerido.nombre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => aplicarCombo(comboSugerido)}
                className="bg-zinc-950 text-amber-400 font-extrabold text-xs px-3 py-1 rounded-lg shrink-0"
              >
                Aplicar
              </button>
            </div>
          )}

          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
              <div>
                <p className="text-xs text-zinc-400">{totalItems} artículo(s) en tu bolsa</p>
                <p className="font-extrabold text-lg text-white">S/ {total.toFixed(2)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCarritoAbierto(true)}
              className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold px-5 py-3 rounded-xl text-sm flex items-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              Ver carrito
            </button>
          </div>
        </div>
      )}

      {indiceDetalle !== null && (
        <MenuDetalleModal
          productos={productosFiltrados}
          indice={indiceDetalle}
          onChangeIndice={setIndiceDetalle}
          onClose={() => setIndiceDetalle(null)}
          onAgregar={agregarAlCarrito}
        />
      )}

      <MenuCarritoDrawer
        abierto={carritoAbierto}
        etiquetaMesa={cuentaMesa.etiqueta}
        carrito={carrito}
        total={total}
        enviando={enviando}
        whatsappConfigurado={Boolean(waDestino)}
        onClose={() => setCarritoAbierto(false)}
        onSumar={sumarItem}
        onRestar={restarItem}
        onEliminar={eliminarItem}
        onEnviar={enviarPedido}
      />
    </div>
  )
}