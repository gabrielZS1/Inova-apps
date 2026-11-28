import { NavLink, Outlet, useLocation } from 'react-router'
import { LayoutDashboard, HardHat, Users, Clock, Contact, LogOut, Download, CalendarDays, Truck, Menu, Package, FileText, Wallet, HandCoins } from 'lucide-react'
import { BotaoInstalar } from './Instalar'
import { supabase } from '../lib/supabase'
import { cx } from './ui'

const I = {
  inicio: { to: '/', label: 'Início', icon: LayoutDashboard, end: true },
  obras: { to: '/obras', label: 'Obras', icon: HardHat },
  agenda: { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  estoque: { to: '/estoque', label: 'Estoque', icon: Package },
  orcamentos: { to: '/orcamentos', label: 'Orçamentos', icon: FileText },
  clientes: { to: '/clientes', label: 'Clientes', icon: Contact },
  fornecedores: { to: '/fornecedores', label: 'Fornecedores', icon: Truck },
  equipe: { to: '/colaboradores', label: 'Equipe', icon: Users },
  ponto: { to: '/ponto', label: 'Ponto', icon: Clock },
  pagamentos: { to: '/pagamentos', label: 'Pagamentos e vales', icon: HandCoins },
  financeiro: { to: '/financeiro', label: 'Financeiro', icon: Wallet },
}

export const grupos = [
  { titulo: null, itens: [I.inicio, I.obras, I.agenda, I.estoque] },
  { titulo: 'Comercial', itens: [I.orcamentos, I.clientes, I.fornecedores] },
  { titulo: 'Equipe', itens: [I.equipe, I.ponto, I.pagamentos] },
  { titulo: 'Dinheiro', itens: [I.financeiro] },
]
const itens = grupos.flatMap((g) => g.itens)

// no celular: 4 atalhos + "Mais"
const itensCelular = [I.inicio, I.obras, I.estoque, I.financeiro]
const maisAtivo = itens.filter((i) => !itensCelular.includes(i)).map((i) => i.to)
itensCelular.push({ to: '/mais', label: 'Mais', icon: Menu, ativoEm: ['/mais', ...maisAtivo] })

export const gruposMais = grupos
  .map((g) => ({ ...g, itens: g.itens.filter((i) => !itensCelular.includes(i)) }))
  .filter((g) => g.itens.length)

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
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
          {grupos.map((g, gi) => (
            <div key={gi} className={cx('flex flex-col gap-0.5', gi > 0 && 'mt-3')}>
              {g.titulo && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sand-400">{g.titulo}</p>}
              {g.itens.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.end}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-sand-600 hover:bg-sand-100 hover:text-sand-900',
                    )
                  }
                >
                  <i.icon className="size-[18px]" />
                  {i.label}
                </NavLink>
              ))}
            </div>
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
