import { createClient } from '@supabase/supabase-js'

const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const K_SESSAO = 'inova-ponto:sessao'
const K_FILA = 'inova-ponto:fila'
const K_CACHE = 'inova-ponto:cache'

export class SessaoInvalida extends Error {}
export class SemInternet extends Error {}

async function rpc(nome, args) {
  let res
  try {
    res = await supabase.rpc(nome, args)
  } catch {
    throw new SemInternet()
  }
  const { data, error } = res
  if (error) {
    if (error.message?.includes('SESSAO_INVALIDA')) throw new SessaoInvalida()
    if (!error.code || error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')) throw new SemInternet()
    throw new Error(error.message)
  }
  return data
}

// ---------- sessão ----------
export const getSessao = () => JSON.parse(localStorage.getItem(K_SESSAO) || 'null')

// Identificador deste celular. Fica guardado mesmo depois de sair do app,
// e o servidor prende o acesso do colaborador ao primeiro celular usado.
const K_APARELHO = 'inova-ponto:aparelho'
function aparelhoId() {
  let id = localStorage.getItem(K_APARELHO)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(K_APARELHO, id)
  }
  return id
}
function aparelhoDesc() {
  const ua = navigator.userAgent
  const so = /iphone/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) ? 'iPad' : /android/i.test(ua) ? (ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\sBuild|\))/)?.[1] || 'Android') : /windows/i.test(ua) ? 'Computador Windows' : /mac/i.test(ua) ? 'Mac' : 'Outro aparelho'
  const nav = /edg/i.test(ua) ? 'Edge' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /crios|chrome/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'navegador'
  const instalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? ' (app instalado)' : ''
  return `${so} · ${nav}${instalado}`
}

export async function login(cpf, pin) {
  const s = await rpc('ponto_login', { p_cpf: cpf, p_pin: pin, p_aparelho: aparelhoId(), p_aparelho_desc: aparelhoDesc() })
  if (s?.erro) throw new Error(s.erro)
  localStorage.setItem(K_SESSAO, JSON.stringify(s))
  return s
}

export async function logout() {
  const s = getSessao()
  localStorage.removeItem(K_SESSAO)
  localStorage.removeItem(K_CACHE)
  if (s) rpc('ponto_logout', { p_token: s.token }).catch(() => {})
}

// ---------- dados ----------
export async function carregar() {
  const s = getSessao()
  try {
    const d = await rpc('ponto_me', { p_token: s.token })
    localStorage.setItem(K_CACHE, JSON.stringify({ ...d, em: Date.now() }))
    return { ...d, offline: false }
  } catch (e) {
    if (e instanceof SemInternet) {
      const c = JSON.parse(localStorage.getItem(K_CACHE) || 'null')
      if (c) return { ...c, offline: true }
    }
    throw e
  }
}

// ---------- fila offline ----------
export const getFila = () => JSON.parse(localStorage.getItem(K_FILA) || '[]')
const setFila = (f) => localStorage.setItem(K_FILA, JSON.stringify(f))

export async function registrar({ obraId, tipo, pos }) {
  const s = getSessao()
  const args = {
    p_token: s.token,
    p_obra_id: obraId,
    p_tipo: tipo,
    p_lat: pos?.lat ?? null,
    p_lng: pos?.lng ?? null,
    p_precisao: pos?.precisao ?? null,
    p_horario_dispositivo: new Date().toISOString(),
    p_offline: false,
  }
  try {
    return { ...(await rpc('ponto_registrar', args)), pendente: false }
  } catch (e) {
    if (!(e instanceof SemInternet)) throw e
    setFila([...getFila(), { ...args, p_offline: true }])
    return { tipo, registrado_em: args.p_horario_dispositivo, pendente: true }
  }
}

/** Envia marcações guardadas sem internet. Retorna quantas foram enviadas. */
export async function sincronizar() {
  const fila = getFila()
  if (!fila.length) return 0
  const resto = []
  let enviadas = 0
  for (const item of fila) {
    try {
      await rpc('ponto_registrar', item)
      enviadas++
    } catch (e) {
      if (e instanceof SemInternet) resto.push(item)
      // outros erros (ex.: saiu da obra): descarta para não travar a fila
    }
  }
  setFila(resto)
  return enviadas
}

export async function reportarFalta({ obraId, titulo, quantidade, descricao }) {
  const s = getSessao()
  return rpc('ponto_reportar', { p_token: s.token, p_obra_id: obraId, p_titulo: titulo, p_quantidade: quantidade || null, p_descricao: descricao || null })
}

// ---------- GPS ----------
export function pegarLocalizacao() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    )
  })
}

export function distancia(a, b) {
  const R = 6371000
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
