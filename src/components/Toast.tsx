import { useEffect } from 'react'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'

export interface ToastMessage {
  id: number
  text: string
  type: 'success' | 'error'
}

interface Props {
  toast: ToastMessage | null
  onClose: () => void
}

export default function Toast({ toast, onClose }: Props) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onClose, 3200)
    return () => clearTimeout(t)
  }, [toast, onClose])

  if (!toast) return null

  const isSuccess = toast.type === 'success'

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm w-full px-4 pointer-events-none">
      <div
        className={`pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-xs text-sm font-medium ${
          isSuccess
            ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
            : 'bg-red-950/95 border-red-500/40 text-red-100'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        ) : (
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
        )}
        <p className="flex-1 leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onClose}
          className="text-white/70 hover:text-white p-0.5 rounded-md"
          aria-label="Cerrar notificación"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}