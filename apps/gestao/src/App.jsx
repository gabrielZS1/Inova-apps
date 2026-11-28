import { Routes, Route, Navigate } from 'react-router'
import { useAuth } from './auth/AuthProvider'
import Login from './auth/Login'
import Layout from './components/Layout'
import { Loading, Button } from './components/ui'
import { supabase } from './lib/supabase'
import Dashboard from './pages/Dashboard'
import Obras from './pages/Obras'
import ObraDetalhe from './pages/ObraDetalhe'
import Colaboradores from './pages/Colaboradores'
import ColaboradorDetalhe from './pages/ColaboradorDetalhe'
import Ponto from './pages/Ponto'
import Clientes from './pages/Clientes'
import Fornecedores from './pages/Fornecedores'
import Agenda from './pages/Agenda'
import Mais from './pages/Mais'

export default function App() {
  const { session, isAdmin, loading } = useAuth()

  if (loading) return <Loading />
  if (!session) return <Login />
  if (!isAdmin)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="font-medium">Esta conta não tem acesso ao painel.</p>
          <p className="mt-1 text-sm text-sand-500">Peça para a administradora liberar seu acesso.</p>
          <Button variant="secondary" className="mt-4" onClick={() => supabase.auth.signOut()}>
            Sair
          </Button>
        </div>
      </div>
    )

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="obras" element={<Obras />} />
        <Route path="obras/:id" element={<ObraDetalhe />} />
        <Route path="colaboradores" element={<Colaboradores />} />
        <Route path="colaboradores/:id" element={<ColaboradorDetalhe />} />
        <Route path="ponto" element={<Ponto />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="fornecedores" element={<Fornecedores />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="mais" element={<Mais />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
