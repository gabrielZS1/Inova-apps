import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, HardHat, MapPin, PackageX, Users, Search } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { data } from '../lib/format'
import { PageHeader, Button, Card, Badge, Loading, ErrorBox, Empty, cx } from '../components/ui'
import ObraForm, { STATUS_OBRA } from './ObraForm'

export default function Obras() {
  const nav = useNavigate()
  const [novo, setNovo] = useState(false)
  const [filtro, setFiltro] = useState('ativas')
  const [busca, setBusca] = useState('')
  const { data: obras, loading, error, reload } = useData(async () =>
    check(
      await supabase
        .from('obras')
        .select('*, clientes(nome), obra_lembretes(id, concluido, tipo), obra_equipe(colaborador_id)')
        .order('created_at', { ascending: false }),
    ),
  )

  const lista = (obras || [])
    .filter((o) => (filtro === 'ativas' ? o.status !== 'concluida' : filtro === 'concluidas' ? o.status === 'concluida' : true))
    .filter((o) => !busca || `${o.nome} ${o.clientes?.nome ?? ''} ${o.endereco ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Obras"
        subtitle="Cada obra reúne equipe, lembretes e materiais faltantes."
        actions={
          <Button onClick={() => setNovo(true)}>
            <Plus className="size-4" /> Nova obra
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg bg-sand-200/60 p-1">
          {[
            ['ativas', 'Ativas'],
            ['concluidas', 'Concluídas'],
            ['todas', 'Todas'],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFiltro(v)}
              className={cx('rounded-md px-3 py-1.5 text-sm font-medium', filtro === v ? 'bg-white shadow-sm' : 'text-sand-600')}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar obra ou cliente"
            className="h-10 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !obras ? (
        <Loading />
      ) : lista.length === 0 ? (
        <Card>
          <Empty
            icon={HardHat}
            title={obras?.length ? 'Nenhuma obra neste filtro' : 'Nenhuma obra cadastrada'}
            text="Cadastre a primeira obra para começar a organizar equipe e materiais."
            action={
              <Button onClick={() => setNovo(true)}>
                <Plus className="size-4" /> Nova obra
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((o) => {
            const pend = o.obra_lembretes.filter((l) => !l.concluido)
            const mat = pend.filter((l) => l.tipo === 'material').length
            const st = STATUS_OBRA[o.status]
            return (
              <Link key={o.id} to={`/obras/${o.id}`}>
                <Card className="flex h-full flex-col p-5 transition-shadow hover:shadow-md">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h3 className="font-semibold leading-snug">{o.nome}</h3>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <p className="text-sm text-sand-500">{o.clientes?.nome || 'Sem cliente'}</p>
                  {o.endereco && (
                    <p className="mt-2 flex items-start gap-1.5 text-sm text-sand-600">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" />
                      <span className="line-clamp-2">{o.endereco}</span>
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-sm text-sand-600">
                    <span className="flex items-center gap-1.5">
                      <Users className="size-4" /> {o.obra_equipe.length}
                    </span>
                    {mat > 0 && (
                      <span className="flex items-center gap-1.5 font-medium text-amber-700">
                        <PackageX className="size-4" /> {mat} faltando
                      </span>
                    )}
                    {pend.length - mat > 0 && <span>{pend.length - mat} lembrete(s)</span>}
                    {o.previsao_fim && <span className="ml-auto text-xs text-sand-500">até {data(o.previsao_fim)}</span>}
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}

      {novo && <ObraForm open onClose={() => setNovo(false)} onSaved={(o) => nav(`/obras/${o.id}`)} />}
    </>
  )
}
