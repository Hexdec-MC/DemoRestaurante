import { supabase } from './supabase'

export async function subirImagen(file: File, carpeta: 'productos' | 'insumos'): Promise<string | null> {
  const ext = file.name.split('.').pop()
  const nombreArchivo = `${carpeta}/${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`

  const { error } = await supabase.storage.from('imagenes').upload(nombreArchivo, file)
  if (error) {
    alert('Error al subir imagen: ' + error.message)
    return null
  }

  const { data } = supabase.storage.from('imagenes').getPublicUrl(nombreArchivo)
  return data.publicUrl
}

export async function eliminarImagenPorUrl(url?: string | null) {
  if (!url) return
  const partes = url.split('/imagenes/')
  if (partes.length < 2) return
  await supabase.storage.from('imagenes').remove([partes[1]])
}
