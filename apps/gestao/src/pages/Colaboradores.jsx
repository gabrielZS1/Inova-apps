import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, Users, Search, ChevronRight, Phone } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { PageHeader, Button, Card, Badge, Loading, ErrorBox, Empty, Avatar, Modal, cx } from '../components/ui'
import ColaboradorForm from './ColaboradorForm'

export default function Colaboradores() {
  const nav = useNavigate()
  const [novo, setNovo] = useState(false)
  const [busca, setBusca] = useState('')
  const [inativos, setInativos] = useState(false)
  const { data: lista, loading, error, reload } = useData(async () =>
    check(await supabase.from('colaboradores').select('id, nome, funcao, telefone, ativo, obra_equipe(obras(nome, status))').order('nome')),
  )

  const filtrados = (lista || [])
    .filter((c) => c.ativo !== inativos)
    .filter((c) => !busca || `${c.nome} ${c.funcao ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Equipe"
        subtitle="Colaboradores, documentos e acesso ao app de ponto."
        actions={
          <Button onClick={() => setNovo(true)}>
            <Plus className="size-4" /> Novo colaborador
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg bg-sand-200/60 p-1">
          {[
            [false, 'Ativos'],
            [true, 'Desligados'],
          ].map(([v, l]) => (
            <button key={l} onClick={() => setInativos(v)} className={cx('rounded-md px-3 py-1.5 text-sm font-medium', inativos === v ? 'bg-white shadow-sm' : 'text-sand-600')}>
              {l}
            </button>
          ))}
        </div>
        <div className="relative w-full min-w-0 sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome ou função"
            className="h-10 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !lista ? (
        <Loading />
      ) : (
        <Card>
          {filtrados.length === 0 ? (
            <Empty
              icon={Users}
              title={lista?.length ? 'Ninguém encontrado' : 'Nenhum colaborador cadastrado'}
              action={
                !lista?.length && (
                  <Button onClick={() => setNovo(true)}>
                    <Plus className="size-4" /> Cadastrar o primeiro
                  </Button>
                )
              }
            />
          ) : (
            <ul className="divide-y divide-sand-100">
              {filtrados.map((c) => {
                const obras = c.obra_equipe.map((e) => e.obras).filter((o) => o && o.status !== 'concluida')
                return (
                  <li key={c.id}>
                    <Link to={`/colaboradores/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-50">
                      <Avatar nome={c.nome} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.nome}</p>
                        <p className="truncate text-sm text-sand-500">
                          {c.funcao || 'Sem função'}
                          {obras.length > 0 && ` · ${obras.map((o) => o.nome).join(', ')}`}
                        </p>
                      </div>
                      {c.telefone && (
                        <span className="hidden items-center gap-1 text-sm text-sand-500 sm:flex">
                          <Phone className="size-3.5" /> {c.telefone}
                        </span>
                      )}
                      {!c.ativo && <Badge>Desligado</Badge>}
                      <ChevronRight className="size-4 text-sand-400" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      <Modal open={novo} onClose={() => setNovo(false)} title="Novo colaborador" wide>
        <p className="mb-4 text-sm text-sand-500">Comece com o básico. Endereço, documentos e acesso ao ponto você completa na próxima tela.</p>
        <ColaboradorForm completo={false} onCancel={() => setNovo(false)} onSaved={(c) => nav(`/colaboradores/${c.id}`)} />
      </Modal>
    </>
  )
}
