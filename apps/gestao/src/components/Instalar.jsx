import { useState } from 'react'
import { Download, Share, SquarePlus, X } from 'lucide-react'
import { useInstalar } from '../lib/install'

const CHAVE_FECHADO = 'pwa:banner-fechado'

/** Passo a passo para iPhone/iPad (o Safari não tem botão de instalar). */
export function InstrucoesIOS({ onFechar }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center" onClick={onFechar}>
      <div className="w-full max-w-sm rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sand-900 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Instalar no iPhone</h2>
          <button type="button" onClick={onFechar} className="rounded-full p-1.5 text-sand-500 hover:bg-sand-100" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
        <ol className="flex flex-col gap-4 text-sm">
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-600">1</span>
            <span>
              Abra este site no <b>Safari</b>.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-600">2</span>
            <span className="flex flex-wrap items-center gap-1">
              Toque em <b>Compartilhar</b> <Share className="inline size-4 text-sky-600" /> na barra do navegador.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-600">3</span>
            <span className="flex flex-wrap items-center gap-1">
              Escolha <b>Adicionar à Tela de Início</b> <SquarePlus className="inline size-4" /> e confirme.
            </span>
          </li>
        </ol>
        <button type="button" onClick={onFechar} className="mt-6 h-11 w-full rounded-xl bg-brand-500 font-semibold text-white active:bg-brand-600">
          Entendi
        </button>
      </div>
    </div>
  )
}

/** Botão "Instalar app" (só aparece quando dá para instalar). */
export function BotaoInstalar({ className, children }) {
  const { modo, instalar } = useInstalar()
  const [ios, setIos] = useState(false)
  if (!modo) return null
  return (
    <>
      <button type="button" onClick={() => (modo === 'ios' ? setIos(true) : instalar())} className={className}>
        {children ?? (
          <>
            <Download className="size-[18px]" /> Instalar app
          </>
        )}
      </button>
      {ios && <InstrucoesIOS onFechar={() => setIos(false)} />}
    </>
  )
}

/** Faixa de convite para instalar, que some se fechada. */
export function BannerInstalar({ titulo = 'Instale o app', texto = 'Abra direto da tela inicial, como um aplicativo.', className = '' }) {
  const { modo, instalar } = useInstalar()
  const [fechado, setFechado] = useState(() => localStorage.getItem(CHAVE_FECHADO) === '1')
  const [ios, setIos] = useState(false)
  if (!modo || fechado) return null

  const fechar = () => {
    localStorage.setItem(CHAVE_FECHADO, '1')
    setFechado(true)
  }

  return (
    <>
      <div className={`flex items-center gap-3 rounded-2xl bg-sand-900 p-3 pl-4 text-white shadow-lg ${className}`}>
        <img src="/icon-192.png" alt="" className="size-10 rounded-xl bg-white" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{titulo}</p>
          <p className="text-xs text-sand-300">{texto}</p>
        </div>
        <button type="button"
          onClick={() => (modo === 'ios' ? setIos(true) : instalar())}
          className="h-9 shrink-0 rounded-lg bg-brand-500 px-3 text-sm font-semibold active:bg-brand-600"
        >
          Instalar
        </button>
        <button type="button" onClick={fechar} className="-ml-1 rounded-full p-1.5 text-sand-400 hover:text-white" aria-label="Agora não">
          <X className="size-4" />
        </button>
      </div>
      {ios && <InstrucoesIOS onFechar={() => setIos(false)} />}
    </>
  )
}
