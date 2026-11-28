import { NavLink, Outlet, useLocation } from 'react-router'
import { LayoutDashboard, HardHat, Users, Clock, Contact, LogOut, Download, CalendarDays, Truck, Menu } from 'lucide-react'
import { BotaoInstalar } from './Instalar'
import { supabase } from '../lib/supabase'
import { cx } from './ui'

const itens = [
  { to: '/', label: 'Início', icon: LayoutDashboard, end: true },
  { to: '/obras', label: 'Obras', icon: HardHat },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/colaboradores', label: 'Equipe', icon: Users },
  { to: '/ponto', label: 'Ponto', icon: Clock },
  { to: '/clientes', label: 'Clientes', icon: Contact },
  { to: '/fornecedores', label: 'Fornecedores', icon: Truck },
]

// no celular: 4 atalhos + "Mais"
const itensCelular = [
  itens[0],
  itens[1],
  itens[2],
  itens[4],
  { to: '/mais', label: 'Mais', icon: Menu, ativoEm: ['/mais', '/colaboradores', '/clientes', '/fornecedores'] },
]

export const itensMais = [itens[3], itens[5], itens[6]]

export default function Layout() {
  const { pathname } = useLocation()
  return (
    <div className="min-h-dvh lg:pl-60">
      {/* Barra lateral (desktop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-sand-200 bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <img src="/logo.png" alt="" className="size-11 mix-blend-multiply" />
          <div className="leading-tight">
            <p className="font-semibold tracking-wide text-brand-600">INOVA</p>
            <p className="text-xs text-sand-500">Empreiteira</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          {itens.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.end}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-sand-600 hover:bg-sand-100 hover:text-sand-900',
                )
              }
            >
              <i.icon className="size-[18px]" />
              {i.label}
            </NavLink>
          ))}
        </nav>
        <BotaoInstalar className="mx-3 flex items-center gap-3 rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100" />
        <button
          onClick={() => supabase.auth.signOut()}
          className="m-3 mt-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sand-500 hover:bg-sand-100 hover:text-sand-800"
        >
          <LogOut className="size-[18px]" />
          Sair
        </button>
      </aside>

      {/* Topo (celular) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sand-200 bg-white/90 px-4 py-2.5 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="" className="size-8 mix-blend-multiply" />
          <span className="font-semibold tracking-wide text-brand-600">INOVA</span>
        </div>
        <div className="flex items-center gap-1">
          <BotaoInstalar className="flex h-8 items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 text-sm font-medium text-brand-700">
            <Download className="size-4" /> Instalar
          </BotaoInstalar>
          <button onClick={() => supabase.auth.signOut()} className="rounded-md p-2 text-sand-500" aria-label="Sair">
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      {/* Navegação inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-sand-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {itensCelular.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.end}
            className={({ isActive }) =>
              cx(
                'flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium',
                isActive || i.ativoEm?.some((p) => pathname.startsWith(p)) ? 'text-brand-600' : 'text-sand-500',
              )
            }
          >
            <i.icon className="size-5" />
            {i.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
