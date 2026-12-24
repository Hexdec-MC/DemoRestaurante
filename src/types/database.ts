export interface Insumo {
  id: string
  nombre: string
  categoria: string
  unidad: string
  stock_actual: number
  stock_minimo: number
  imagen_url?: string | null
}

export interface Producto {
  id: string
  nombre: string
  precio: number
  categoria: string
  imagen_url?: string | null
  activo: boolean
  insumo_id?: string | null
  descripcion?: string | null
  cantidad_descuento: number
}

export interface ComboItem {
  producto_id?: string
  insumo_id?: string
  tipo?: 'producto' | 'insumo'
  nombre?: string
  cantidad: number
}

export interface Combo {
  id: string
  nombre: string
  precio_combo: number
  items_combo: ComboItem[]
  activo: boolean
}

export interface UsuarioCaja {
  id: string
  nombre_cajero: string
  usuario: string
  clave: string
  activo: boolean
}

export interface ItemCarrito {
  id: string
  nombre: string
  precio: number
  cantidad: number
  esCombo?: boolean
  items_combo?: ComboItem[]
  imagen_url?: string | null
}

export interface Pedido {
  id: string
  mesa_o_cliente: string
  items: { id: string; nombre: string; cantidad: number; precio: number }[]
  total: number
  metodo_pago: 'pendiente' | 'efectivo' | 'yape' | 'plin'
  origen: 'qr_cliente' | 'caja'
  estado: 'pendiente' | 'cobrado' | 'anulado'
  turno_id?: string | null
  created_at: string
}

export interface TurnoCaja {
  total_gastos: number
  total_ventas: number
  id: string
  fecha_apertura: string
  fecha_cierre?: string | null
  monto_inicial: number
  efectivo_declarado?: number | null
  efectivo_sistema: number
  total_yape_plin: number
  estado: 'abierto' | 'cerrado'
}

export interface GastoCajaRow {
id: string
  local_id?: string
  turno_id: string | null
  tipo: string | null
  motivo?: string | null
  concepto?: string | null
  monto: number
  registrado_por?: string | null
  created_at: string
}

export interface MesaRow { id: string; numero: number; nombre: string }