import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type ToastMessage = {
  id: number
  message: string
}

type ToastContextValue = {
  notify: (message: string) => void
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage
  onDismiss: (id: number) => void
}) {
  return (
    <article className="toast-ticket" data-toast-id={toast.id}>
      <span className="toast-perforation" aria-hidden="true" />
      <p>{toast.message}</p>
      <button type="button" className="toast-dismiss" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)}>
        <span aria-hidden="true">×</span>
      </button>
    </article>
  )
}

export function ToastProvider({
  children,
  duration = 5000,
}: {
  children: ReactNode
  duration?: number
}) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const sequence = useRef(0)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) clearTimeout(timer)
    timers.current.delete(id)
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])
  const notify = useCallback((message: string) => {
    const cleanMessage = message.trim()
    if (!cleanMessage) return
    sequence.current += 1
    const id = sequence.current
    setToasts((current) => [...current, { id, message: cleanMessage }])
    timers.current.set(id, setTimeout(() => dismiss(id), duration))
  }, [dismiss, duration])

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer)
    timers.current.clear()
  }, [])

  useEffect(() => {
    if (toasts.length === 0) return
    const dismissLatest = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss(toasts[toasts.length - 1].id)
    }
    window.addEventListener('keydown', dismissLatest)
    return () => window.removeEventListener('keydown', dismissLatest)
  }, [toasts, dismiss])

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite" aria-relevant="additions text" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within a ToastProvider')
  return context
}

export function useOptionalToast() {
  return useContext(ToastContext)
}