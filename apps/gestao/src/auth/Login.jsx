import { useState } from 'react'
import { supabase, traduzErro } from '../lib/supabase'
import { Button, Input } from '../components/ui'
import { BannerInstalar } from '../components/Instalar'

export default function Login() {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [loading, setLoading] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setErro('')
    setAviso('')
    setLoading(true)
    const { data, error } =
      modo === 'entrar'
        ? await supabase.auth.signInWithPassword({ email, password: senha })
        : await supabase.auth.signUp({ email, password: senha })
    setLoading(false)
    if (error) return setErro(traduzErro(error.message))
    if (modo === 'criar' && !data.session) {
      setAviso('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre aqui.')
      setModo('entrar')
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-500 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_60%)]" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="text-3xl font-semibold leading-tight">
            Obras, equipe e clientes
            <br />
            num só lugar.
          </p>
          <p className="mt-3 max-w-md text-brand-100">Gestão da Inova Empreiteira.</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={enviar} className="w-full max-w-sm">
          <img src="/logo.png" alt="Inova Empreiteira" className="mx-auto mb-8 h-28 w-auto mix-blend-multiply" />
          <h1 className="text-xl font-semibold">{modo === 'entrar' ? 'Entrar' : 'Criar conta de administrador'}</h1>
          <p className="mb-6 mt-1 text-sm text-sand-500">
            {modo === 'entrar' ? 'Acesse o painel de gestão.' : 'A primeira conta criada vira a conta principal da empresa.'}
          </p>

          <div className="flex flex-col gap-4">
            <Input label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input
              label="Senha"
              type="password"
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
            {aviso && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{aviso}</p>}
            <Button type="submit" size="lg" loading={loading}>
              {modo === 'entrar' ? 'Entrar' : 'Criar conta'}
            </Button>
          </div>

          <BannerInstalar titulo="Instale o Inova Gestão" texto="Abra direto da tela inicial ou da área de trabalho." className="mt-6" />

          <p className="mt-6 text-center text-sm text-sand-500">
            {modo === 'entrar' ? 'Primeiro acesso? ' : 'Já tem conta? '}
            <button type="button" className="font-medium text-brand-600 hover:underline" onClick={() => setModo(modo === 'entrar' ? 'criar' : 'entrar')}>
              {modo === 'entrar' ? 'Criar conta' : 'Entrar'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
