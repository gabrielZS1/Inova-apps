import { useCallback, useEffect, useRef, useState } from 'react'
import { LogOut, LogOut as LogOutIcon, LogIn, Camera, MapPin, PackageX, WifiOff, Loader2, CheckCircle2, AlertTriangle, X, ChevronDown, CloudUpload } from 'lucide-react'
import {
  carregar, registrar, sincronizar, getFila, reportarFalta, pegarLocalizacao, distancia, logout, SessaoInvalida, SemInternet,
} from './lib/api'
import { BannerInstalar } from './components/Instalar'
import Selfie from './components/Selfie'

const TZ = 'America/Sao_Paulo'
const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ })

export default function Home({ sessao, onSair }) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [obraId, setObraId] = useState(() => localStorage.getItem('inova-ponto:obra'))
  const [pos, setPos] = useState(undefined) // undefined = procurando, null = sem GPS
  const [batendo, setBatendo] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [falta, setFalta] = useState(false)
  const [agora, setAgora] = useState(() => new Date())
  const [fila, setFila] = useState(getFila().length)
  const [confirmando, setConfirmando] = useState(false)
  const gpsRef = useRef(null)
  const selfieRef = useRef(null)
  const [camera, setCamera] = useState('carregando')

  const sair = useCallback(() => {
    logout()
    onSair()
  }, [onSair])

  const atualizar = useCallback(async () => {
    try {
      const enviadas = await sincronizar().catch(() => 0)
      setFila(getFila().length)
      const d = await carregar()
      setDados(d)
      setErro('')
      if (enviadas) setResultado({ tipo: 'sync', n: enviadas })
    } catch (e) {
      if (e instanceof SessaoInvalida) return sair()
      setErro(e instanceof SemInternet ? 'Sem internet' : e.message)
    }
  }, [sair])

  useEffect(() => {
    atualizar()
    pegarLocalizacao().then(setPos)
    const t = setInterval(() => setAgora(new Date()), 1000)
    const online = () => atualizar()
    const visivel = () => document.visibilityState === 'visible' && atualizar()
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', visivel)
    return () => {
      clearInterval(t)
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', visivel)
    }
  }, [atualizar])

  // Escolhe a obra: a última usada, senão a mais perto pelo GPS, senão a primeira
  const obras = dados?.obras ?? []
  let obra = obras.find((o) => o.id === obraId)
  if (!obra && obras.length) {
    const comGps = pos ? obras.filter((o) => o.lat != null) : []
    obra = comGps.length ? comGps.sort((a, b) => distancia(pos, a) - distancia(pos, b))[0] : obras[0]
  }
  const dist = obra && pos && obra.lat != null ? Math.round(distancia(pos, obra)) : null
  const longe = dist != null && dist > obra.raio_m + Math.min(pos.precisao ?? 0, 100)

  // Marcações de hoje = servidor + fila offline
  const pendentesHoje = getFila()
    .filter((f) => new Date(f.p_horario_dispositivo).toLocaleDateString('en-CA', { timeZone: TZ }) === hojeSP())
    .map((f) => ({ id: f.p_horario_dispositivo, tipo: f.p_tipo, registrado_em: f.p_horario_dispositivo, pendente: true, obra: obras.find((o) => o.id === f.p_obra_id)?.nome }))
  const hoje = [...(dados?.hoje ?? []), ...pendentesHoje].sort((a, b) => new Date(a.registrado_em) - new Date(b.registrado_em))
  const ultimo = hoje.at(-1)
  const proximo = ultimo?.tipo === 'entrada' ? 'saida' : 'entrada'

  // 1º toque: abre a pergunta de confirmação e já começa a buscar o GPS
  const pedirConfirmacao = () => {
    if (!obra) return
    setResultado(null)
    gpsRef.current = pegarLocalizacao()
    setConfirmando(true)
  }

  const bater = async (semFoto = false) => {
    if (!obra) return
    const foto = semFoto ? null : selfieRef.current?.capturar()
    if (!semFoto && !foto) return // câmera ainda não pronta
    setConfirmando(false)
    setBatendo(true)
    setResultado(null)
    const p = await (gpsRef.current ?? pegarLocalizacao())
    gpsRef.current = null
    if (p) setPos(p)
    try {
      const r = await registrar({ obraId: obra.id, tipo: proximo, pos: p, foto })
      setResultado({ ...r, semGps: !p, semFoto: !foto })
      setFila(getFila().length)
      if (navigator.vibrate) navigator.vibrate(120)
      if (!r.pendente) await atualizar()
      else setDados((d) => ({ ...d }))
    } catch (e) {
      if (e instanceof SessaoInvalida) return sair()
      setResultado({ erro: e.message })
    }
    setBatendo(false)
  }

  const primeiroNome = sessao.nome.split(' ')[0]
  const saudacao = agora.getHours() < 12 ? 'Bom dia' : agora.getHours() < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="flex min-h-full flex-col bg-sand-50 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {/* Topo */}
      <header className="bg-brand-500 px-5 pb-16 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold tracking-[0.2em] text-brand-100">INOVA PONTO</p>
          <button onClick={() => confirm('Sair do app? Vai precisar do CPF e PIN para entrar de novo.') && sair()} className="-mr-2 rounded-full p-2 text-brand-100 active:bg-brand-600" aria-label="Sair">
            <LogOut className="size-5" />
          </button>
        </div>
        <p className="mt-3 text-xl">
          {saudacao}, <b>{primeiroNome}</b>
        </p>
        <p className="text-5xl font-bold tabular tracking-tight">{agora.toLocaleTimeString('pt-BR', { timeZone: TZ })}</p>
        <p className="text-sm text-brand-100 first-letter:uppercase">{agora.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </header>

      <main className="-mt-10 flex flex-1 flex-col gap-4 px-4">
        {(dados?.offline || erro) && (
          <div className="flex items-center gap-2 rounded-xl bg-sand-800 px-4 py-3 text-sm text-white">
            <WifiOff className="size-4 shrink-0" />
            Sem internet. Pode bater o ponto normalmente — ele é enviado quando o sinal voltar.
          </div>
        )}
        {fila > 0 && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900">
            <CloudUpload className="size-4 shrink-0" /> {fila} marcação(ões) esperando internet para enviar.
          </div>
        )}

        <BannerInstalar titulo="Coloque o ponto na tela inicial" texto="Abre com um toque, igual a um aplicativo." />

        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand-200">
          {!dados && !erro ? (
            <div className="grid h-64 place-items-center text-sand-400">
              <Loader2 className="size-8 animate-spin" />
            </div>
          ) : obras.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-semibold">Você não está em nenhuma obra</p>
              <p className="mt-1 text-sm text-sand-500">Fale com o escritório para te colocarem na equipe da obra.</p>
            </div>
          ) : (
            <>
              {/* Obra */}
              <label className="relative block">
                <span className="text-xs font-medium uppercase tracking-wide text-sand-500">Obra</span>
                <div className="mt-1 flex items-center gap-2">
                  <MapPin className="size-5 shrink-0 text-brand-500" />
                  <span className="flex-1 truncate text-lg font-semibold">{obra?.nome}</span>
                  {obras.length > 1 && <ChevronDown className="size-5 text-sand-400" />}
                </div>
                {obras.length > 1 && (
                  <select
                    value={obra?.id}
                    onChange={(e) => {
                      setObraId(e.target.value)
                      localStorage.setItem('inova-ponto:obra', e.target.value)
                    }}
                    className="absolute inset-0 opacity-0"
                    aria-label="Trocar obra"
                  >
                    {obras.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nome}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <p className={`ml-7 mt-0.5 text-sm ${longe ? 'font-medium text-amber-700' : 'text-sand-500'}`}>
                {dist == null
                  ? pos === undefined
                    ? 'Procurando GPS…'
                    : pos === null
                      ? 'GPS desligado — ative a localização do celular'
                      : obra?.endereco || 'Obra sem localização cadastrada' : longe ? `Você está a ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : dist + ' m'} da obra` : 'Você está na obra ✓'}
              </p>

              {/* Botão */}
              <div className="my-6 flex justify-center">
                <button
                  onClick={pedirConfirmacao}
                  disabled={batendo || !obra}
                  className={`relative grid size-56 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 disabled:opacity-70 ${
                    proximo === 'entrada' ? 'bg-emerald-600 shadow-emerald-600/30' : 'bg-brand-500 shadow-brand-500/30'
                  }`}
                >
                  <span className={`absolute inset-3 rounded-full border-4 ${proximo === 'entrada' ? 'border-emerald-400/50' : 'border-brand-300/50'}`} />
                  {batendo ? (
                    <Loader2 className="size-12 animate-spin" />
                  ) : (
                    <span className="flex flex-col items-center">
                      <span className="text-sm font-medium uppercase tracking-widest opacity-80">Marcar</span>
                      <span className="text-4xl font-extrabold tracking-wide">{proximo === 'entrada' ? 'ENTRADA' : 'SAÍDA'}</span>
                    </span>
                  )}
                </button>
              </div>

              <Resultado r={resultado} onFechar={() => setResultado(null)} />

              <p className="text-center text-sm text-sand-500">
                {ultimo?.tipo === 'entrada' ? (
                  <>
                    Na obra desde <b className="text-sand-800">{hora(ultimo.registrado_em)}</b>
                  </>
                ) : ultimo ? (
                  <>Saída registrada às {hora(ultimo.registrado_em)}</>
                ) : (
                  'Nenhuma marcação hoje'
                )}
              </p>
            </>
          )}
        </section>

        {obras.length > 0 && (
          <button
            onClick={() => setFalta(true)}
            className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 text-left shadow-sm ring-1 ring-sand-200 active:bg-sand-100"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <PackageX className="size-6" />
            </span>
            <span>
              <span className="block font-semibold">Avisar falta de material</span>
              <span className="text-sm text-sand-500">O escritório recebe na hora</span>
            </span>
          </button>
        )}

        {hoje.length > 0 && (
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand-200">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sand-500">Hoje</h2>
            <ol className="flex flex-col gap-3">
              {hoje.map((r) => (
                <li key={r.id} className="flex items-center gap-3">
                  <span className={`size-2.5 rounded-full ${r.tipo === 'entrada' ? 'bg-emerald-500' : 'bg-brand-500'}`} />
                  <span className="w-16 font-semibold tabular">{hora(r.registrado_em)}</span>
                  <span className="flex-1 truncate text-sand-600">
                    {r.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                    {r.obra && obras.length > 1 && ` · ${r.obra}`}
                  </span>
                  {r.pendente && <CloudUpload className="size-4 text-amber-600" aria-label="Aguardando internet" />}
                  {r.dentro_raio === false && <AlertTriangle className="size-4 text-amber-600" aria-label="Fora da obra" />}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>

      {falta && obra && <FaltaMaterial obras={obras} obraInicial={obra.id} onFechar={() => setFalta(false)} />}

      {confirmando && obra && (
        <div className="fixed inset-0 z-50 flex items-end bg-sand-900/50 sm:items-center sm:justify-center" onClick={() => setConfirmando(false)}>
          <div
            role="alertdialog"
            aria-labelledby="confirma-titulo"
            className="max-h-dvh w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-sm sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirma-titulo" className="flex items-center justify-center gap-2 text-center text-xl font-bold">
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${proximo === 'entrada' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-600'}`}>
                {proximo === 'entrada' ? <LogIn className="size-5" /> : <LogOutIcon className="size-5" />}
              </span>
              Deseja confirmar sua {proximo === 'entrada' ? 'entrada' : 'saída'}?
            </h2>

            <div className="mt-4">
              <Selfie ref={selfieRef} onEstado={setCamera}>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-center text-white">
                  <p className="text-2xl font-bold tabular">{agora.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}</p>
                  <p className="flex items-center justify-center gap-1 truncate text-sm">
                    <MapPin className="size-3.5 shrink-0" /> {obra.nome}
                  </p>
                </div>
              </Selfie>
              {camera === 'pronta' && <p className="mt-2 text-center text-sm text-sand-500">Centralize o rosto no círculo</p>}
              {longe && <p className="mt-2 text-center text-sm font-medium text-amber-700">Atenção: você parece estar longe da obra.</p>}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {camera === 'erro' ? (
                <>
                  <button onClick={() => selfieRef.current?.tentarDeNovo()} className="h-12 rounded-2xl bg-sand-800 font-semibold text-white active:bg-sand-900">
                    Tentar abrir a câmera de novo
                  </button>
                  <button
                    onClick={() => bater(true)}
                    className={`h-14 rounded-2xl text-lg font-bold text-white ${proximo === 'entrada' ? 'bg-emerald-600 active:bg-emerald-700' : 'bg-brand-500 active:bg-brand-600'}`}
                  >
                    Confirmar sem foto
                  </button>
                  <p className="text-center text-xs text-sand-500">A marcação sem foto aparece para o escritório conferir.</p>
                </>
              ) : (
                <button
                  onClick={() => bater(false)}
                  disabled={camera !== 'pronta'}
                  className={`flex h-14 items-center justify-center gap-2 rounded-2xl text-lg font-bold text-white disabled:opacity-60 ${proximo === 'entrada' ? 'bg-emerald-600 active:bg-emerald-700' : 'bg-brand-500 active:bg-brand-600'}`}
                >
                  <Camera className="size-5" /> Tirar selfie e confirmar
                </button>
              )}
              <button onClick={() => setConfirmando(false)} className="h-12 rounded-2xl font-semibold text-sand-600 active:bg-sand-100">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Resultado({ r, onFechar }) {
  if (!r) return null
  let tom, icone, texto
  if (r.erro) {
    tom = 'bg-red-50 text-red-800'
    icone = <AlertTriangle className="size-5 shrink-0" />
    texto = r.erro
  } else if (r.tipo === 'sync') {
    tom = 'bg-emerald-50 text-emerald-800'
    icone = <CheckCircle2 className="size-5 shrink-0" />
    texto = `${r.n} marcação(ões) feitas sem internet foram enviadas.`
  } else {
    const t = r.tipo === 'entrada' ? 'Entrada' : 'Saída'
    if (r.pendente) {
      tom = 'bg-amber-50 text-amber-900'
      icone = <CloudUpload className="size-5 shrink-0" />
      texto = `${t} às ${hora(r.registrado_em)} guardada no celular. Vai ser enviada quando tiver internet.`
    } else if (r.dentro_raio === false) {
      tom = 'bg-amber-50 text-amber-900'
      icone = <AlertTriangle className="size-5 shrink-0" />
      texto = `${t} às ${hora(r.registrado_em)} registrada, mas você parece estar longe da obra (${r.distancia_m} m). O escritório vai conferir.`
    } else {
      tom = 'bg-emerald-50 text-emerald-800'
      icone = <CheckCircle2 className="size-5 shrink-0" />
      texto = `${t} registrada às ${hora(r.registrado_em)}${r.semGps ? ' (sem GPS — ative a localização)' : ''}.${r.semFoto ? ' Sem selfie: o escritório vai conferir.' : ''}`
    }
  }
  return (
    <div className={`mb-4 flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium ${tom}`}>
      {icone}
      <span className="flex-1">{texto}</span>
      <button onClick={onFechar} aria-label="Fechar" className="-m-1 p-1 opacity-60">
        <X className="size-4" />
      </button>
    </div>
  )
}

function FaltaMaterial({ obras, obraInicial, onFechar }) {
  const [obraId, setObraId] = useState(obraInicial)
  const [titulo, setTitulo] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [obs, setObs] = useState('')
  const [estado, setEstado] = useState('editando')
  const [erro, setErro] = useState('')

  const enviar = async (e) => {
    e.preventDefault()
    setEstado('enviando')
    setErro('')
    try {
      await reportarFalta({ obraId, titulo, quantidade, descricao: obs })
      setEstado('ok')
      setTimeout(onFechar, 1600)
    } catch (err) {
      setErro(err instanceof SemInternet ? 'Sem internet. Tente de novo quando tiver sinal.' : err.message)
      setEstado('editando')
    }
  }

  const campo = 'w-full rounded-xl border border-sand-300 bg-white px-4 py-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20'

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-sand-900/40" onClick={onFechar}>
      <div className="w-full rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        {estado === 'ok' ? (
          <div className="flex flex-col items-center py-10 text-center">
            <CheckCircle2 className="size-14 text-emerald-600" />
            <p className="mt-3 text-lg font-semibold">Aviso enviado!</p>
            <p className="text-sand-500">O escritório já está sabendo.</p>
          </div>
        ) : (
          <form onSubmit={enviar} className="flex flex-col gap-3">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-lg font-semibold">O que está faltando?</h2>
              <button type="button" onClick={onFechar} className="rounded-full p-2 text-sand-500 active:bg-sand-100" aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
            {obras.length > 1 && (
              <select value={obraId} onChange={(e) => setObraId(e.target.value)} className={campo}>
                {obras.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nome}
                  </option>
                ))}
              </select>
            )}
            <input autoFocus required maxLength={150} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Material (ex.: cimento, areia, prego 17x21)" className={campo} />
            <input maxLength={50} value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder="Quantidade (ex.: 10 sacos)" className={campo} />
            <textarea maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Observação (opcional)" rows={2} className={campo} />
            {erro && <p className="text-sm font-medium text-red-600">{erro}</p>}
            <button disabled={estado === 'enviando'} className="mt-1 flex h-14 items-center justify-center gap-2 rounded-xl bg-brand-500 text-lg font-semibold text-white active:bg-brand-600 disabled:opacity-60">
              {estado === 'enviando' && <Loader2 className="size-5 animate-spin" />}
              Enviar aviso
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
