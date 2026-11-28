import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'

const Ctx = createContext(() => {})

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const toast = useCallback((msg, tipo = 'ok') => {
    const id = Math.random()
    setItems((i) => [...i, { id, msg, tipo }])
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), tipo === 'erro' ? 6000 : 3000)
  }, [])

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex max-w-md items-center gap-2 rounded-lg bg-sand-900 px-4 py-3 text-sm text-white shadow-lg"
          >
            {t.tipo === 'erro' ? <AlertCircle className="size-4 shrink-0 text-red-400" /> : <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />}
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
