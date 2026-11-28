import { useSyncExternalStore } from 'react'

// O evento de instalação pode disparar antes do React montar,
// por isso é capturado aqui (este arquivo é importado no main.jsx).
let promptEvento = null
let versao = 0
const ouvintes = new Set()
const avisar = () => {
  versao++
  ouvintes.forEach((f) => f())
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  promptEvento = e
  avisar()
})
window.addEventListener('appinstalled', () => {
  promptEvento = null
  localStorage.setItem('pwa:instalado', '1')
  avisar()
})

export const estaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

export const ehIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const assinar = (f) => {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}

/** { modo: 'nativo' | 'ios' | null, instalar() } — null quando já está instalado ou o navegador não suporta */
export function useInstalar() {
  useSyncExternalStore(assinar, () => versao)
  let modo = null
  if (!estaInstalado()) {
    if (promptEvento) modo = 'nativo'
    else if (ehIOS()) modo = 'ios'
  }
  const instalar = async () => {
    if (!promptEvento) return false
    promptEvento.prompt()
    const { outcome } = await promptEvento.userChoice
    if (outcome === 'accepted') promptEvento = null
    avisar()
    return outcome === 'accepted'
  }
  return { modo, instalar }
}
