import { useState } from 'react'
import { Delete, Loader2 } from 'lucide-react'
import { login, SemInternet } from './lib/api'
import { BannerInstalar } from './components/Instalar'
import { ehIOS, estaInstalado } from './lib/install'

const fmtCpf = (v) =>
  v.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')

export default function Login({ onEntrar }) {
  const [etapa, setEtapa] = useState('cpf')
  const [cpf, setCpf] = useState('')
  const [pin, setPin] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  const digitos = etapa === 'cpf' ? cpf : pin
  const iphoneNoNavegador = ehIOS() && !estaInstalado()
  const max = etapa === 'cpf' ? 11 : 6

  const tecla = (t) => {
    setErro('')
    const set = etapa === 'cpf' ? setCpf : setPin
    if (t === 'apagar') return set((v) => v.slice(0, -1))
    set((v) => (v.length < max ? v + t : v))
  }

  const avancar = async () => {
    if (etapa === 'cpf') {
      if (cpf.length !== 11) return setErro('Digite os 11 números do CPF')
      return setEtapa('pin')
    }
    if (pin.length < 4) return setErro('O PIN tem de 4 a 6 números')
    setCarregando(true)
    try {
      onEntrar(await login(cpf, pin))
    } catch (e) {
      setErro(e instanceof SemInternet ? 'Sem internet. Tente de novo quando tiver sinal.' : e.message)
      setPin('')
    }
    setCarregando(false)
  }

  return (
    <div className="flex h-full flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <BannerInstalar titulo="Instale o Inova Ponto" texto="Abre com um toque, igual a um aplicativo." className="mb-6" />
      <img src="/logo.png" alt="Inova Empreiteira" className="mx-auto h-24 w-auto" />
      <p className="mt-2 text-center text-sm font-medium tracking-[0.2em] text-sand-500">PONTO</p>

      <div className="mt-8 flex flex-1 flex-col items-center">
        <p className="text-lg font-semibold">{etapa === 'cpf' ? 'Digite seu CPF' : 'Digite seu PIN'}</p>
        {etapa === 'pin' && (
          <button onClick={() => { setEtapa('cpf'); setPin(''); setErro('') }} className="mt-1 text-sm text-sand-500 underline">
            CPF {fmtCpf(cpf)} · trocar
          </button>
        )}

        <div className="mt-5 flex h-14 items-center justify-center">
          {etapa === 'cpf' ? (
            <p className="text-3xl font-semibold tracking-wide tabular">{fmtCpf(cpf) || <span className="text-sand-300">000.000.000-00</span>}</p>
          ) : (
            <div className="flex gap-3">
              {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
                <span key={i} className={`size-4 rounded-full ${i < pin.length ? 'bg-brand-500' : 'bg-sand-200'}`} />
              ))}
            </div>
          )}
        </div>
        <p className="min-h-6 text-center text-sm font-medium text-red-600">{erro}</p>
        {iphoneNoNavegador && (
          <p className="mt-2 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
            <b>No iPhone, instale o app antes de entrar</b> (botão Instalar lá em cima). Seu acesso fica preso ao primeiro lugar onde você entrar.
          </p>
        )}

        <div className="mt-auto grid w-full max-w-xs grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <Tecla key={n} onClick={() => tecla(n)}>
              {n}
            </Tecla>
          ))}
          <Tecla onClick={() => tecla('apagar')} aria-label="Apagar" disabled={!digitos}>
            <Delete className="size-7" />
          </Tecla>
          <Tecla onClick={() => tecla('0')}>0</Tecla>
          <button
            onClick={avancar}
            disabled={carregando}
            className="grid h-16 place-items-center rounded-2xl bg-brand-500 text-lg font-semibold text-white active:bg-brand-600 disabled:opacity-60"
          >
            {carregando ? <Loader2 className="size-6 animate-spin" /> : etapa === 'cpf' ? 'OK' : 'Entrar'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Tecla({ children, ...props }) {
  return (
    <button {...props} className="grid h-16 place-items-center rounded-2xl bg-sand-100 text-2xl font-semibold text-sand-800 active:bg-sand-200 disabled:opacity-40">
      {children}
    </button>
  )
}
