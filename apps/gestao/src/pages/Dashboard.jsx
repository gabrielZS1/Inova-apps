import { Link } from 'react-router'
import { HardHat, Users, PackageX, Clock, MapPinOff, ChevronRight, ShieldAlert } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { agruparPorDia } from '../lib/ponto'
import { hora, data, duracao, dataHora, diaSP, hojeSP, TZ } from '../lib/format'
import { TIPOS_AGENDA } from '../lib/agenda'
import { Card, Stat, Loading, ErrorBox, Badge, Avatar, Empty } from '../components/ui'

async function carregar() {
  const inicioHoje = new Date()
  inicioHoje.setHours(0, 0, 0, 0)
  const [obras, colabs, lembretes, registros] = await Promise.all([
    supabase.from('obras').select('id', { count: 'exact', head: true }).eq('status', 'em_andamento'),
    supabase.from('colaboradores').select('id', { count: 'exact', head: true }).eq('ativo', true),
    supabase
      .from('obra_lembretes')
      .select('*, obras(id, nome), colaboradores(nome)')
      .eq('concluido', false)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('ponto_registros')
      .select('*, colaboradores(nome), obras(nome)')
      .gte('registrado_em', inicioHoje.toISOString())
      .order('registrado_em'),
  ])
  ;[obras, colabs, lembretes, registros].forEach(check)
  const [agenda, alertas] = await Promise.all([
    supabase
      .from('compromissos')
      .select('*, obras(id, nome, endereco), clientes(id, nome, telefone), fornecedores(id, nome, telefone)')
      .eq('concluido', false)
      .gte('inicio', inicioHoje.toISOString())
      .lt('inicio', new Date(inicioHoje.getTime() + 8 * 864e5).toISOString())
      .order('inicio')
      .limit(6),
    supabase.rpc('alertas_aparelho'),
  ])
  return {
    obrasAtivas: obras.count, colabsAtivos: colabs.count, lembretes: lembretes.data, registros: registros.data,
    agenda: check(agenda), alertas: check(alertas),
  }
}

const ordemPrioridade = { alta: 0, normal: 1, baixa: 2 }

export default function Dashboard() {
  const { data: d, loading, error, reload } = useData(carregar)

  if (loading && !d) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const dias = agruparPorDia(d.registros)
  const naObra = dias.filter((g) => g.aberto)
  const materiais = d.lembretes.filter((l) => l.tipo === 'material')
  const pendencias = [...d.lembretes].sort((a, b) => ordemPrioridade[a.prioridade] - ordemPrioridade[b.prioridade]).slice(0, 8)
  const nomeColab = (id) => d.registros.find((r) => r.colaborador_id === id)?.colaboradores?.nome

  const hojeTxt = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-sand-500 first-letter:uppercase">{hojeTxt}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Bom trabalho hoje!</h1>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Obras em andamento" value={d.obrasAtivas} icon={HardHat} />
        <Stat label="Na obra agora" value={naObra.length} icon={Clock} tone="green" />
        <Stat label="Materiais faltando" value={materiais.length} icon={PackageX} tone="amber" />
        <Stat label="Colaboradores ativos" value={d.colabsAtivos} icon={Users} tone="blue" />
      </div>

      {d.alertas.map((a) => (
        <Link
          key={a.colaborador_id}
          to={`/colaboradores/${a.colaborador_id}?aba=acesso`}
          className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 hover:bg-red-100"
        >
          <ShieldAlert className="size-5 shrink-0 text-red-600" />
          <span className="flex-1">
            Tentaram entrar no ponto de <b>{a.nome}</b> em <b>outro celular</b> em {dataHora(a.em)}. Toque para ver.
          </span>
          <ChevronRight className="size-4" />
        </Link>
      ))}

      <Card className="mb-6">
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
          <h2 className="font-semibold">Próximos compromissos</h2>
          <Link to="/agenda" className="text-sm font-medium text-brand-600 hover:underline">
            Abrir agenda
          </Link>
        </div>
        {d.agenda.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-sand-500">Nada marcado para os próximos 7 dias.</p>
        ) : (
          <ul className="divide-y divide-sand-100">
            {d.agenda.map((c) => (
              <li key={c.id}>
                <Link to="/agenda" className="flex items-center gap-3 px-5 py-3 hover:bg-sand-50">
                  <div className="w-14 shrink-0 text-center">
                    <p className="text-xs font-medium uppercase text-sand-500">{diaSP(c.inicio) === hojeSP() ? 'Hoje' : new Date(c.inicio).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: TZ }).replace('.', '')}</p>
                    <p className="font-semibold tabular">{hora(c.inicio)}</p>
                  </div>
                  <span className={`h-9 w-1 shrink-0 rounded-full ${TIPOS_AGENDA[c.tipo].cor}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.titulo}</p>
                    <p className="truncate text-sm text-sand-500">
                      {TIPOS_AGENDA[c.tipo].label}
                      {c.obras && ` · ${c.obras.nome}`}
                      {c.clientes && ` · ${c.clientes.nome}`}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-sand-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
            <h2 className="font-semibold">Pendências nas obras</h2>
            <Link to="/obras" className="text-sm font-medium text-brand-600 hover:underline">
              Ver obras
            </Link>
          </div>
          {pendencias.length === 0 ? (
            <Empty icon={PackageX} title="Nada pendente" text="Materiais faltantes e tarefas das obras aparecem aqui." />
          ) : (
            <ul className="divide-y divide-sand-100">
              {pendencias.map((l) => (
                <li key={l.id}>
                  <Link to={`/obras/${l.obra_id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-sand-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {l.titulo}
                        {l.quantidade && <span className="font-normal text-sand-500"> · {l.quantidade}</span>}
                      </p>
                      <p className="truncate text-sm text-sand-500">
                        {l.obras?.nome}
                        {l.origem === 'colaborador' && l.colaboradores && ` · avisado por ${l.colaboradores.nome.split(' ')[0]}`}
                        {l.prazo && ` · até ${data(l.prazo)}`}
                      </p>
                    </div>
                    {l.tipo === 'material' && <Badge tone="amber">Material</Badge>}
                    {l.prioridade === 'alta' && <Badge tone="red">Urgente</Badge>}
                    <ChevronRight className="size-4 text-sand-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
            <h2 className="font-semibold">Ponto de hoje</h2>
            <Link to="/ponto" className="text-sm font-medium text-brand-600 hover:underline">
              Ver tudo
            </Link>
          </div>
          {dias.length === 0 ? (
            <Empty icon={Clock} title="Ninguém bateu ponto ainda" text="As marcações do app de ponto aparecem aqui na hora." />
          ) : (
            <ul className="divide-y divide-sand-100">
              {dias.map((g) => {
                const ult = g.registros[g.registros.length - 1]
                return (
                  <li key={g.colaborador_id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar nome={nomeColab(g.colaborador_id)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{nomeColab(g.colaborador_id)}</p>
                      <p className="truncate text-sm text-sand-500">
                        {ult.obras?.nome} · {g.aberto ? `desde ${hora(g.periodos.at(-1).entrada.registrado_em)}` : `saiu ${hora(ult.registrado_em)}`}
                      </p>
                    </div>
                    {g.foraDoRaio && <MapPinOff className="size-4 text-amber-600" aria-label="Marcou fora da obra" />}
                    {g.aberto ? <Badge tone="green">Na obra</Badge> : <span className="text-sm text-sand-500 tabular">{duracao(g.totalMs)}</span>}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
