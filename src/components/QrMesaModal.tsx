import { useEffect, useRef, useState } from 'react'
import { X, Download, Printer, QrCode } from 'lucide-react'
import { useTenant } from '../context/TenantContext'

interface Props {
  open: boolean
  onClose: () => void
  nombreRestaurante?: string
  slugRestaurante?: string | null
}

export default function QrMesaModal({
  open,
  onClose,
  nombreRestaurante,
  slugRestaurante,
}: Props) {
  const { local } = useTenant()
  const nombreVisible = nombreRestaurante?.trim() || local?.nombre || 'Restaurante'
  const slugEfectivo = (slugRestaurante ?? local?.slug ?? '').trim()

  const [mesa, setMesa] = useState<number>(1)
  const [cantidadMesas, setCantidadMesas] = useState<number>(8)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [errorQr, setErrorQr] = useState<string>('')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const urlMesa = slugEfectivo
    ? `${window.location.origin}/r/${encodeURIComponent(slugEfectivo)}?mesa=${mesa}`
    : `${window.location.origin}/?mesa=${mesa}`

  useEffect(() => {
    if (!open) return
    let cancelado = false

    async function generar() {
      setErrorQr('')
      try {
        const QRCode = await import('qrcode')
        const dataUrl = await QRCode.toDataURL(urlMesa, {
          width: 360,
          margin: 2,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        })
        if (!cancelado) setQrDataUrl(dataUrl)
      } catch {
        if (!cancelado) {
          setQrDataUrl('')
          setErrorQr(
            'Instala "qrcode" (npm i qrcode @types/qrcode) para generar códigos QR escaneables por cámara.'
          )
        }
      }
    }

    void generar()
    return () => {
      cancelado = true
    }
  }, [open, urlMesa])

  if (!open) return null

  const descargarPng = () => {
    if (!qrDataUrl) return
    const prefijo = slugEfectivo || 'local'
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `qr-${prefijo}-mesa-${mesa}.png`
    a.click()
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 text-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-lg leading-tight">Generador de QR por Mesa</h2>
              <p className="text-xs text-slate-500">Enlace directo a la carta digital</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector rápido de mesas */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Selecciona una mesa</span>
            <label className="flex items-center gap-1.5">
              <span>Total mesas:</span>
              <input
                type="number"
                min={1}
                max={60}
                value={cantidadMesas}
                onChange={(e) =>
                  setCantidadMesas(Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                }
                className="w-16 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-center font-semibold"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1">
            {Array.from({ length: cantidadMesas }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setMesa(num)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  mesa === num
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Mesa {num}
              </button>
            ))}
          </div>
        </div>

        {/* Tarjeta imprimible */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col items-center text-center space-y-3 print:border-0 print:bg-white">
          <p className="text-xs uppercase tracking-widest text-blue-700 font-extrabold">
            {nombreVisible}
          </p>
          <p className="text-2xl font-black text-slate-900">MESA {mesa}</p>

          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Mesa ${mesa}`}
              className="w-52 h-52 rounded-2xl bg-white p-2 border border-slate-200 shadow-xs"
            />
          ) : (
            <div className="w-52 h-52 rounded-2xl bg-white border border-dashed border-slate-300 flex items-center justify-center p-4 text-xs text-slate-500">
              {errorQr || 'Generando QR...'}
            </div>
          )}

          <p className="text-[11px] font-mono text-slate-500 break-all">{urlMesa}</p>
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-semibold flex items-center gap-2 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" /> Imprimir
          </button>
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={descargarPng}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Descargar PNG
          </button>
        </div>
      </div>
    </div>
  )
}