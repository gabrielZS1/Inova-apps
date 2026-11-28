import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './lib/install'
import { registerSW } from 'virtual:pwa-register'

// Quando sair versão nova na Vercel, o app baixa e recarrega sozinho.
// Também confere se há atualização a cada 30 min e quando o app volta a ficar visível.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    setInterval(() => reg.update(), 30 * 60 * 1000)
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update())
  },
})
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
