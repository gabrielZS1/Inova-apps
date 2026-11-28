import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router'
import {
  ArrowLeft, Pencil, Trash2, Plus, PackageX, ListTodo, Bell, Check, Smartphone, UserPlus, X, MapPin, Calendar, Wallet, MessageCircle,
} from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, data, dataHora } from '../lib/format'
import { PageHeader, Button, Card, Badge, Loading, ErrorBox, Empty, Tabs, Avatar, Input, Select, cx } from '../components/ui'
import { useToast } from '../components/toast'
import PontoTabela from '../components/PontoTabela'
import PedirMaterial from '../components/PedirMaterial'
import ObraForm, { STATUS_OBRA } from './ObraForm'

const TIPOS = {
  material: { label: 'Material faltando', icon: PackageX, tone: 'amber' },
  tarefa: { label: 'Tarefa', icon: ListTodo, tone: 'blue' },
  lembrete: { label: 'Lembrete', icon: Bell, tone: 'neutral' },
}

export default function ObraDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const [aba, setAba] = useState('lembretes')
  const [editar, setEditar] = useState(false)

  const { data: obra, loading, error, reload } = useData(
    async () =>
      check(
        await supabase
          .from('obras')
          .select('*, clientes(id, nome, telefone), obra_lembretes(*, colaboradores(nome)), obra_equipe(colaboradores(id, nome, funcao, ativo))')
          .eq('id', id)
          .single(),
      ),
    [id],
  )

  if (loading && !obra) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const pendentes = obra.obra_lembretes.filter((l) => !l.concluido)
  const st = STATUS_OBRA[obra.status]

  const excluir = async () => {
    if (!confirm(`Excluir a obra "${obra.nome}"? Lembretes e equipe dela serão apagados. As marcações de ponto continuam guardadas.`)) return
    try {
      check(await supabase.from('obras').delete().eq('id', id))
      toast('Obra excluída')
      nav('/obras')
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  return (
    <>
      <PageHeader
        back={
          <Link to="/obras" className="mb-2 inline-flex items-center gap-1 text-sm text-sand-500 hover:text-sand-800">
            <ArrowLeft className="size-4" /> Obras
          </Link>
        }
        title={obra.nome}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            {obra.clientes?.nome ?? 'Sem cliente'}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditar(true)}>
              <Pencil className="size-4" /> Editar
            </Button>
            <Button variant="danger" onClick={excluir} aria-label="Excluir obra">
              <Trash2 className="size-4" />
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 text-sm sm:grid-cols-3">
        <Info icon={MapPin} label="Local">
          {obra.endereco || '—'}
          {obra.lat && obra.lng ? (
            <a href={`https://www.google.com/maps?q=${obra.lat},${obra.lng}`} target="_blank" rel="noreferrer" className="ml-1 text-brand-600 hover:underline">
              mapa
            </a>
          ) : (
            <span className="ml-1 text-amber-700">(sem GPS)</span>
          )}
        </Info>
        <Info icon={Calendar} label="Prazo">
          {data(obra.data_inicio)} → {data(obra.previsao_fim)}
        </Info>
        <Info icon={Wallet} label="Valor orçado">
          {brl(obra.valor_orcado)}
        </Info>
      </div>

      <Tabs
        value={aba}
        onChange={setAba}
        tabs={[
          { value: 'lembretes', label: 'Lembretes', count: pendentes.length },
          { value: 'equipe', label: 'Equipe', count: obra.obra_equipe.length },
          { value: 'ponto', label: 'Ponto' },
        ]}
      />

      {aba === 'lembretes' && <Lembretes obra={obra} reload={reload} />}
      {aba === 'equipe' && <Equipe obra={obra} reload={reload} />}
      {aba === 'ponto' && <PontoObra obraId={obra.id} />}

      {obra.descricao && (
        <Card className="mt-6 p-5">
          <h3 className="mb-1 text-sm font-semibold text-sand-600">Descrição do serviço</h3>
          <p className="whitespace-pre-wrap text-sm">{obra.descricao}</p>
        </Card>
      )}

      {editar && <ObraForm open obra={obra} onClose={() => setEditar(false)} onSaved={reload} />}
    </>
  )
}

function Info({ icon: Icon, label, children }) {
  return (
    <Card className="flex gap-3 p-4">
      <Icon className="mt-0.5 size-4 shrink-0 text-brand-500" />
      <div className="min-w-0">
        <p className="text-xs text-sand-500">{label}</p>
        <p className="mt-0.5">{children}</p>
      </div>
    </Card>
  )
}

function Lembretes({ obra, reload }) {
  const toast = useToast()
  const [tipo, setTipo] = useState('material')
  const [titulo, setTitulo] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [prioridade, setPrioridade] = useState('normal')
  const [prazo, setPrazo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [verConcluidos, setVerConcluidos] = useState(false)
  const [pedir, setPedir] = useState(false)
  const materiaisPend = obra.obra_lembretes.filter((l) => !l.concluido && l.tipo === 'material')

  const ordem = { alta: 0, normal: 1, baixa: 2 }
  const pendentes = obra.obra_lembretes.filter((l) => !l.concluido).sort((a, b) => ordem[a.prioridade] - ordem[b.prioridade] || new Date(b.created_at) - new Date(a.created_at))
  const concluidos = obra.obra_lembretes.filter((l) => l.concluido).sort((a, b) => new Date(b.concluido_em) - new Date(a.concluido_em))

  const adicionar = async (e) => {
    e.preventDefault()
    if (!titulo.trim()) return
    setSalvando(true)
    try {
      check(
        await supabase.from('obra_lembretes').insert({
          obra_id: obra.id, tipo, titulo: titulo.trim(), quantidade: quantidade || null, prioridade, prazo: prazo || null,
        }),
      )
      setTitulo('')
      setQuantidade('')
      setPrazo('')
      setPrioridade('normal')
      reload()
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  const alternar = async (l) => {
    try {
      const status = l.tipo === 'material' ? { status_material: l.concluido ? 'pendente' : 'entregue' } : {}
      check(await supabase.from('obra_lembretes').update({ concluido: !l.concluido, concluido_em: l.concluido ? null : new Date().toISOString(), ...status }).eq('id', l.id))
      reload()
    } catch (err) {
      toast(err.message, 'erro')
    }
  }

  const remover = async (l) => {
    if (!confirm(`Apagar "${l.titulo}"?`)) return
    check(await supabase.from('obra_lembretes').delete().eq('id', l.id))
    reload()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="h-fit p-5 lg:col-span-2">
        <h3 className="mb-4 font-semibold">Adicionar</h3>
        <form onSubmit={adicionar} className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(TIPOS).map(([v, t]) => (
              <button
                type="button"
                key={v}
                onClick={() => setTipo(v)}
                className={cx(
                  'flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors',
                  tipo === v ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-sand-200 text-sand-600 hover:bg-sand-50',
                )}
              >
                <t.icon className="size-5" />
                {t.label.split(' ')[0]}
              </button>
            ))}
          </div>
          <Input
            label={tipo === 'material' ? 'Qual material?' : 'O quê?'}
            placeholder={tipo === 'material' ? 'Ex.: Cimento CP-II' : tipo === 'tarefa' ? 'Ex.: Chamar eletricista' : 'Ex.: Cliente pediu orçamento da área'}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            {tipo === 'material' ? (
              <Input label="Quantidade" maxLength={50} placeholder="Ex.: 10 sacos" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            ) : (
              <Input label="Prazo" type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
            )}
            <Select label="Prioridade" value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
              <option value="baixa">Baixa</option>
              <option value="normal">Normal</option>
              <option value="alta">Urgente</option>
            </Select>
          </div>
          <Button type="submit" loading={salvando}>
            <Plus className="size-4" /> Adicionar
          </Button>
        </form>
      </Card>

      <div className="lg:col-span-3">
        {materiaisPend.length > 0 && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-900">
              <b>{materiaisPend.length}</b> material(is) faltando nesta obra
            </p>
            <Button size="sm" variant="secondary" onClick={() => setPedir(true)}>
              <MessageCircle className="size-4 text-emerald-600" /> Pedir ao fornecedor
            </Button>
          </div>
        )}
        {pedir && <PedirMaterial obra={obra} materiais={materiaisPend} onClose={() => setPedir(false)} />}
        <Card>
          {pendentes.length === 0 ? (
            <Empty icon={Check} title="Tudo em dia nesta obra" text="Materiais faltantes avisados pela equipe no app de ponto também aparecem aqui." />
          ) : (
            <ul className="divide-y divide-sand-100">
              {pendentes.map((l) => (
                <ItemLembrete key={l.id} l={l} onToggle={() => alternar(l)} onDelete={() => remover(l)} />
              ))}
            </ul>
          )}
        </Card>
        {concluidos.length > 0 && (
          <div className="mt-4">
            <button onClick={() => setVerConcluidos((v) => !v)} className="text-sm font-medium text-sand-600 hover:text-sand-900">
              {verConcluidos ? 'Esconder' : 'Ver'} concluídos ({concluidos.length})
            </button>
            {verConcluidos && (
              <Card className="mt-2">
                <ul className="divide-y divide-sand-100">
                  {concluidos.map((l) => (
                    <ItemLembrete key={l.id} l={l} onToggle={() => alternar(l)} onDelete={() => remover(l)} />
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ItemLembrete({ l, onToggle, onDelete }) {
  const t = TIPOS[l.tipo]
  return (
    <li className="group flex items-start gap-3 px-4 py-3">
      <button
        onClick={onToggle}
        aria-label={l.concluido ? 'Marcar como pendente' : 'Marcar como resolvido'}
        className={cx(
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 transition-colors',
          l.concluido ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-sand-300 hover:border-brand-500',
        )}
      >
        {l.concluido && <Check className="size-4" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cx('font-medium', l.concluido && 'text-sand-400 line-through')}>
          {l.titulo}
          {l.quantidade && <span className="font-normal text-sand-500"> · {l.quantidade}</span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-sand-500">
          <Badge tone={t.tone}>
            <t.icon className="size-3" />
            {t.label}
          </Badge>
          {l.prioridade === 'alta' && !l.concluido && <Badge tone="red">Urgente</Badge>}
          {l.origem === 'colaborador' && (
            <Badge tone="brand">
              <Smartphone className="size-3" />
              {l.colaboradores?.nome?.split(' ')[0] ?? 'Equipe'} avisou
            </Badge>
          )}
          {l.prazo && <span>até {data(l.prazo)}</span>}
          <span>{l.concluido ? `resolvido ${dataHora(l.concluido_em)}` : dataHora(l.created_at)}</span>
        </div>
        {l.descricao && <p className="mt-1 text-sm text-sand-600">{l.descricao}</p>}
      </div>
      <button onClick={onDelete} className="rounded p-1 text-sand-400 opacity-60 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100" aria-label="Apagar">
        <Trash2 className="size-4" />
      </button>
    </li>
  )
}

function Equipe({ obra, reload }) {
  const toast = useToast()
  const [sel, setSel] = useState('')
  const { data: todos } = useData(async () => check(await supabase.from('colaboradores').select('id, nome, funcao').eq('ativo', true).order('nome')), [])
  const naObra = new Set(obra.obra_equipe.map((e) => e.colaboradores.id))
  const disponiveis = (todos || []).filter((c) => !naObra.has(c.id))

  const adicionar = async () => {
    if (!sel) return
    try {
      check(await supabase.from('obra_equipe').insert({ obra_id: obra.id, colaborador_id: sel }))
      setSel('')
      reload()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }
  const remover = async (cid) => {
    check(await supabase.from('obra_equipe').delete().eq('obra_id', obra.id).eq('colaborador_id', cid))
    reload()
  }

  return (
    <Card>
      <div className="flex flex-wrap items-end gap-2 border-b border-sand-200 p-4">
        <Select label="Colocar na obra" value={sel} onChange={(e) => setSel(e.target.value)} className="w-full sm:w-auto sm:min-w-56 sm:flex-1">
          <option value="">Escolha um colaborador…</option>
          {disponiveis.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
              {c.funcao ? ` — ${c.funcao}` : ''}
            </option>
          ))}
        </Select>
        <Button onClick={adicionar} disabled={!sel}>
          <UserPlus className="size-4" /> Adicionar
        </Button>
      </div>
      <p className="border-b border-sand-100 bg-sand-50 px-4 py-2 text-xs text-sand-500">
        Só quem está na equipe consegue bater ponto e avisar falta de material nesta obra.
      </p>
      {obra.obra_equipe.length === 0 ? (
        <Empty title="Ninguém nesta obra ainda" />
      ) : (
        <ul className="divide-y divide-sand-100">
          {obra.obra_equipe.map(({ colaboradores: c }) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar nome={c.nome} />
              <Link to={`/colaboradores/${c.id}`} className="min-w-0 flex-1 hover:underline">
                <p className="truncate font-medium">{c.nome}</p>
                <p className="truncate text-sm text-sand-500">{c.funcao || '—'}</p>
              </Link>
              <button onClick={() => remover(c.id)} className="rounded p-1.5 text-sand-400 hover:bg-red-50 hover:text-red-600" aria-label={`Tirar ${c.nome} da obra`}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function PontoObra({ obraId }) {
  const { data: regs, loading } = useData(async () => {
    const desde = new Date(Date.now() - 31 * 864e5).toISOString()
    return check(
      await supabase.from('ponto_registros').select('*, colaboradores(nome), obras(nome)').eq('obra_id', obraId).gte('registrado_em', desde).order('registrado_em'),
    )
  }, [obraId])
  return (
    <Card>
      <p className="border-b border-sand-200 px-4 py-3 text-sm text-sand-500">Últimos 30 dias nesta obra</p>
      {loading ? <Loading /> : <PontoTabela registros={regs} mostrarObra={false} />}
    </Card>
  )
}
