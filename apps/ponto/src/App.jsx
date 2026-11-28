import { useState } from 'react'
import { getSessao } from './lib/api'
import Login from './Login'
import Home from './Home'

export default function App() {
  const [sessao, setSessao] = useState(getSessao)
  return sessao ? <Home sessao={sessao} onSair={() => setSessao(null)} /> : <Login onEntrar={setSessao} />
}
