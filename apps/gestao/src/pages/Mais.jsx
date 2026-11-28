import { Link } from 'react-router'
import { ChevronRight, LogOut, Download } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { gruposMais } from '../components/Layout'
import { BotaoInstalar } from '../components/Instalar'
import { Card, PageHeader } from '../components/ui'

export default function Mais() {
  return (
    <>
      <PageHeader title="Mais" />
      {gruposMais.map((g, gi) => (
        <div key={gi} className="mb-4">
          {g.titulo && <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-sand-500">{g.titulo}</p>}
          <Card>
            <ul className="divide-y divide-sand-100">
              {g.itens.map((i) => (
                <li key={i.to}>
                  <Link to={i.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sand-50">
                    <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <i.icon className="size-5" />
                    </span>
                    <span className="flex-1 font-medium">{i.label}</span>
                    <ChevronRight className="size-4 text-sand-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ))}
      <Card>
        <BotaoInstalar className="flex w-full items-center gap-3 border-b border-sand-100 px-4 py-3.5 text-left font-medium">
          <span className="grid size-9 place-items-center rounded-lg bg-sand-100 text-sand-600">
            <Download className="size-5" />
          </span>
          Instalar app
        </BotaoInstalar>
        <button onClick={() => supabase.auth.signOut()} className="flex w-full items-center gap-3 px-4 py-3.5 text-left font-medium text-sand-700">
          <span className="grid size-9 place-items-center rounded-lg bg-sand-100 text-sand-600">
            <LogOut className="size-5" />
          </span>
          Sair
        </button>
      </Card>
    </>
  )
}
