import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { IconAlert, IconCheck, IconInfo } from './Icons'

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const seq = useRef(0)

  const dismiss = useCallback((id) => setItems((l) => l.filter((t) => t.id !== id)), [])

  /** toast(message, { type: 'ok'|'warn'|'error'|'info', action: {label, onClick}, key, duration }) */
  const toast = useCallback((message, opts = {}) => {
    const id = ++seq.current
    const item = { id, message, type: opts.type || 'info', action: opts.action, key: opts.key }
    setItems((l) => {
      // un solo toast per "key": evita messaggi ripetuti
      const rest = opts.key ? l.filter((t) => t.key !== opts.key) : l
      return [...rest.slice(-2), item]
    })
    setTimeout(() => dismiss(id), opts.duration || (opts.action ? 5000 : 3200))
  }, [dismiss])

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'ok' ? <IconCheck /> : t.type === 'info' ? <IconInfo /> : <IconAlert />}
            <span>{t.message}</span>
            {t.action && (
              <button onClick={() => { t.action.onClick(); dismiss(t.id) }}>{t.action.label}</button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
