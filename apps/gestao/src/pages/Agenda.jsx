import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  Plus, ChevronLeft, ChevronRight, CalendarDays, MapPin, Bell, Check, Pencil, Trash2, CalendarPlus, Smartphone, Copy, RefreshCw, HardHat, User, Truck,
} from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { diaSP, hojeSP, hora } from '../lib/format'
import { TIPOS_AGENDA, LEMBRETES, FEED_BASE, baixarIcs, linkGoogle } from '../lib/agenda'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Badge, cx } from '../components/ui'
import { useToast } from '../components/toast'

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const SELECT_COMP = '*, obras(id, nome, endereco), clientes(id, nome, telefone), fornecedores(id, nome, telefone)'

const dataLonga = (dia) => {
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function Agenda() {
  const [mes, setMes] = useState(() => hojeSP().slice(0, 7))
  const [dia, setDia] = useState(hojeSP)
  const [editando, setEditando] = useState(null)
  const [sync, setSync] = useState(false)

  const [ano, m] = mes.split('-').map(Number)
  const { data: itens, loading, error, reload } = useData(async () => {
    // pega uma semana a mais em cada ponta por causa do fuso
    const ini = new Date(ano, m - 1, -6).toISOString()
    const fim = new Date(ano, m, 7).toISOString()
    return check(await supabase.from('compromissos').select(SELECT_COMP).gte('inicio', ini).lt('inicio', fim).order('inicio'))
  }, [mes])

  const porDia = useMemo(() => {
    const mapa = {}
    for (const c of itens || []) (mapa[diaSP(c.inicio)] ??= []).push(c)
    return mapa
  }, [itens])

  // grade do mês (começa no domingo)
  const primeiro = new Date(ano, m - 1, 1)
  const celulas = []
  for (let i = -primeiro.getDay(); celulas.length < 42; i++) {
    const d = new Date(ano, m - 1, 1 + i)
    celulas.push({ dia: d.toLocaleDateString('en-CA'), num: d.getDate(), doMes: d.getMonth() === m - 1 })
  }
  while (celulas.length > 35 && celulas.slice(-7).every((c) => !c.doMes)) celulas.splice(-7)

  const mudarMes = (delta) => {
    const d = new Date(ano, m - 1 + delta, 1)
    setMes(d.toLocaleDateString('en-CA').slice(0, 7))
  }
  const irHoje = () => {
    setMes(hojeSP().slice(0, 7))
    setDia(hojeSP())
  }

  const doDia = porDia[dia] || []
  const nomeMes = primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle="Vistorias, reuniões, visitas e entregas."
        actions={
          <>
            <Button variant="secondary" onClick={() => setSync(true)}>
              <Smartphone className="size-4" /> No celular
            </Button>
            <Button onClick={() => setEditando({ dia })}>
              <Plus className="size-4" /> Novo
            </Button>
          </>
        }
      />
      <ErrorBox error={error} onRetry={reload} />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-3 sm:p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold first-letter:uppercase">{nomeMes}</h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={irHoje}>
                Hoje
              </Button>
              <button onClick={() => mudarMes(-1)} className="rounded-lg p-2 hover:bg-sand-100" aria-label="Mês anterior">
                <ChevronLeft className="size-5" />
              </button>
              <button onClick={() => mudarMes(1)} className="rounded-lg p-2 hover:bg-sand-100" aria-label="Próximo mês">
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-xs font-medium text-sand-500">
            {SEMANA.map((s) => (
              <div key={s} className="py-1.5">
                {s}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {celulas.map((c) => {
              const evs = porDia[c.dia] || []
              const sel = c.dia === dia
              const hoje = c.dia === hojeSP()
              return (
                <button
                  key={c.dia}
                  onClick={() => setDia(c.dia)}
                  onDoubleClick={() => setEditando({ dia: c.dia })}
                  className={cx(
                    'flex min-h-14 flex-col items-center rounded-lg p-1 text-sm transition-colors sm:min-h-20 sm:items-stretch sm:p-1.5',
                    sel ? 'bg-brand-50 ring-2 ring-brand-500' : 'hover:bg-sand-50',
                    !c.doMes && 'opacity-40',
                  )}
                >
                  <span
                    className={cx(
                      'grid size-7 place-items-center rounded-full text-sm tabular sm:self-start',
                      hoje && 'bg-brand-500 font-semibold text-white',
                    )}
                  >
                    {c.num}
                  </span>
                  {/* celular: bolinhas / computador: títulos */}
                  <span className="mt-1 flex gap-0.5 sm:hidden">
                    {evs.slice(0, 3).map((e) => (
                      <span key={e.id} className={cx('size-1.5 rounded-full', TIPOS_AGENDA[e.tipo].cor, e.concluido && 'opacity-40')} />
                    ))}
                  </span>
                  <span className="mt-1 hidden flex-col gap-0.5 sm:flex">
                    {evs.slice(0, 2).map((e) => (
                      <span key={e.id} className={cx('truncate rounded px-1 text-left text-[11px] text-white', TIPOS_AGENDA[e.tipo].cor, e.concluido && 'opacity-40 line-through')}>
                        {hora(e.inicio)} {e.titulo}
                      </span>
                    ))}
                    {evs.length > 2 && <span className="text-left text-[11px] text-sand-500">+{evs.length - 2}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </Card>

        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold first-letter:uppercase">{dataLonga(dia)}</h2>
            <Button size="sm" variant="ghost" onClick={() => setEditando({ dia })}>
              <Plus className="size-4" /> Adicionar
            </Button>
          </div>
          {loading && !itens ? (
            <Loading />
          ) : doDia.length === 0 ? (
            <Card>
              <Empty icon={CalendarDays} title="Nada marcado neste dia" />
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {doDia.map((c) => (
                <ItemAgenda key={c.id} c={c} onEditar={() => setEditando(c)} reload={reload} />
              ))}
            </div>
          )}
        </div>
      </div>

      {editando && <CompromissoForm inicial={editando} onClose={() => setEditando(null)} onSaved={(c) => { reload(); setDia(diaSP(c.inicio)); setMes(diaSP(c.inicio).slice(0, 7)) }} />}
      {sync && <SincronizarModal onClose={() => setSync(false)} />}
    </>
  )
}

export function ItemAgenda({ c, onEditar, reload, compacto }) {
  const toast = useToast()
  const t = TIPOS_AGENDA[c.tipo]
  const local = c.local || c.obras?.endereco

  const concluir = async () => {
    check(await supabase.from('compromissos').update({ concluido: !c.concluido }).eq('id', c.id))
    reload()
  }
  const excluir = async () => {
    if (!confirm(`Excluir "${c.titulo}"?`)) return
    check(await supabase.from('compromissos').delete().eq('id', c.id))
    toast('Compromisso excluído')
    reload()
  }

  return (
    <Card className={cx('overflow-hidden', c.concluido && 'opacity-60')}>
      <div className="flex">
        <div className={cx('w-1.5 shrink-0', t.cor)} />
        <div className="min-w-0 flex-1 p-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold tabular text-sand-600">
                {hora(c.inicio)}
                {c.fim && ` – ${hora(c.fim)}`}
              </p>
              <p className={cx('font-semibold', c.concluido && 'line-through')}>{c.titulo}</p>
            </div>
            <Badge tone={t.tone}>{t.label}</Badge>
          </div>
          <div className="mt-2 flex flex-col gap-1 text-sm text-sand-600">
            {local && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(local)}`} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 hover:text-brand-600">
                <MapPin className="mt-0.5 size-3.5 shrink-0" /> {local}
              </a>
            )}
            {c.obras && (
              <Link to={`/obras/${c.obras.id}`} className="flex items-center gap-1.5 hover:text-brand-600">
                <HardHat className="size-3.5" /> {c.obras.nome}
              </Link>
            )}
            {c.clientes && (
              <span className="flex items-center gap-1.5">
                <User className="size-3.5" /> {c.clientes.nome}
                {c.clientes.telefone && <span className="text-sand-400">· {c.clientes.telefone}</span>}
              </span>
            )}
            {c.fornecedores && (
              <span className="flex items-center gap-1.5">
                <Truck className="size-3.5" /> {c.fornecedores.nome}
              </span>
            )}
            {c.lembrete_min != null && !compacto && (
              <span className="flex items-center gap-1.5 text-xs text-sand-500">
                <Bell className="size-3" /> {LEMBRETES.find((l) => l.v === c.lembrete_min)?.label ?? `${c.lembrete_min} min antes`}
              </span>
            )}
            {c.descricao && !compacto && <p className="mt-1 whitespace-pre-wrap text-sand-700">{c.descricao}</p>}
          </div>
          {!compacto && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-sand-100 pt-3">
              <Button size="sm" variant="secondary" onClick={concluir}>
                <Check className="size-4" /> {c.concluido ? 'Reabrir' : 'Feito'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => baixarIcs(c)} title="Baixa o evento para o calendário do celular, com alarme">
                <CalendarPlus className="size-4" /> No celular
              </Button>
              <a href={linkGoogle(c)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-sand-300 bg-white px-3 text-sm font-medium text-sand-800 hover:bg-sand-50">
                Google Agenda
              </a>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" onClick={onEditar} aria-label="Editar">
                <Pencil className="size-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={excluir} aria-label="Excluir" className="hover:text-red-600">
                <Trash2 className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export function CompromissoForm({ inicial, onClose, onSaved }) {
  const toast = useToast()
  const editando = Boolean(inicial.id)
  const [f, setF] = useState(() => ({
    titulo: inicial.titulo ?? '',
    tipo: inicial.tipo ?? 'vistoria',
    dia: inicial.inicio ? diaSP(inicial.inicio) : inicial.dia ?? hojeSP(),
    hora: inicial.inicio ? hora(inicial.inicio) : '09:00',
    horaFim: inicial.fim ? hora(inicial.fim) : '',
    obra_id: inicial.obra_id ?? '',
    cliente_id: inicial.cliente_id ?? '',
    fornecedor_id: inicial.fornecedor_id ?? '',
    local: inicial.local ?? '',
    lembrete_min: inicial.id ? inicial.lembrete_min ?? '' : 60,
    descricao: inicial.descricao ?? '',
  }))
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  const { data: listas } = useData(async () => {
    const [o, c, fo] = await Promise.all([
      supabase.from('obras').select('id, nome, endereco, cliente_id, status').order('nome'),
      supabase.from('clientes').select('id, nome').order('nome'),
      supabase.from('fornecedores').select('id, nome').order('nome'),
    ])
    return { obras: check(o), clientes: check(c), fornecedores: check(fo) }
  })
  const obraSel = listas?.obras.find((o) => o.id === f.obra_id)

  const escolherObra = (e) => {
    const o = listas.obras.find((x) => x.id === e.target.value)
    setF((s) => ({ ...s, obra_id: e.target.value, cliente_id: s.cliente_id || o?.cliente_id || '' }))
  }

  const salvar = async (e) => {
    e.preventDefault()
    const inicio = new Date(`${f.dia}T${f.hora}:00`)
    const fim = f.horaFim ? new Date(`${f.dia}T${f.horaFim}:00`) : null
    if (fim && fim <= inicio) return toast('O horário de término precisa ser depois do início', 'erro')
    setSalvando(true)
    const payload = {
      titulo: f.titulo.trim(),
      tipo: f.tipo,
      inicio: inicio.toISOString(),
      fim: fim?.toISOString() ?? null,
      obra_id: f.obra_id || null,
      cliente_id: f.cliente_id || null,
      fornecedor_id: f.fornecedor_id || null,
      local: f.local.trim() || null,
      lembrete_min: f.lembrete_min === '' ? null : Number(f.lembrete_min),
      descricao: f.descricao.trim() || null,
    }
    try {
      const salvo = editando
        ? check(await supabase.from('compromissos').update(payload).eq('id', inicial.id).select().single())
        : check(await supabase.from('compromissos').insert(payload).select().single())
      toast(editando ? 'Compromisso atualizado' : 'Compromisso agendado')
      onSaved?.(salvo)
      onClose()
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={editando ? 'Editar compromisso' : 'Novo compromisso'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="comp-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="comp-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          {Object.entries(TIPOS_AGENDA).map(([v, t]) => (
            <button
              type="button"
              key={v}
              onClick={() => setF((s) => ({ ...s, tipo: v }))}
              className={cx(
                'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium',
                f.tipo === v ? 'border-sand-800 bg-sand-800 text-white' : 'border-sand-300 text-sand-700 hover:bg-sand-50',
              )}
            >
              <span className={cx('size-2 rounded-full', t.cor)} /> {t.label}
            </button>
          ))}
        </div>
        <Input label="Título" required maxLength={120} placeholder="Ex.: Vistoria final com o cliente" value={f.titulo} onChange={set('titulo')} className="sm:col-span-2" />
        <Input label="Dia" type="date" required value={f.dia} onChange={set('dia')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Início" type="time" required value={f.hora} onChange={set('hora')} />
          <Input label="Término" type="time" value={f.horaFim} onChange={set('horaFim')} />
        </div>
        <Select label="Obra" value={f.obra_id} onChange={escolherObra}>
          <option value="">—</option>
          {listas?.obras.filter((o) => o.status !== 'concluida' || o.id === f.obra_id).map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
        <Select label="Cliente" value={f.cliente_id} onChange={set('cliente_id')}>
          <option value="">—</option>
          {listas?.clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
        <Input label="Local" maxLength={200} placeholder={obraSel?.endereco || 'Endereço ou ponto de encontro'} value={f.local} onChange={set('local')} hint={obraSel?.endereco && !f.local ? 'Vazio = endereço da obra' : undefined} />
        <Select label="Fornecedor" value={f.fornecedor_id} onChange={set('fornecedor_id')}>
          <option value="">—</option>
          {listas?.fornecedores.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome}
            </option>
          ))}
        </Select>
        <Select label="Lembrete" value={f.lembrete_min} onChange={set('lembrete_min')}>
          {LEMBRETES.map((l) => (
            <option key={l.v} value={l.v}>
              {l.label}
            </option>
          ))}
        </Select>
        <div />
        <Textarea label="Anotações" value={f.descricao} onChange={set('descricao')} className="sm:col-span-2" placeholder="O que levar, o que conferir…" />
      </form>
    </Modal>
  )
}

function SincronizarModal({ onClose }) {
  const toast = useToast()
  const { data: feed, reload } = useData(async () => check(await supabase.from('agenda_feed').select('token').eq('id', 1).single()))
  const url = feed ? `${FEED_BASE}?token=${feed.token}` : ''
  const webcal = url.replace(/^https:/, 'webcal:')

  const trocar = async () => {
    if (!confirm('Gerar um link novo? O link antigo para de funcionar e vai precisar assinar de novo nos celulares.')) return
    check(await supabase.from('agenda_feed').update({ token: crypto.randomUUID(), criado_em: new Date().toISOString() }).eq('id', 1))
    reload()
    toast('Link novo gerado')
  }

  return (
    <Modal open wide onClose={onClose} title="Agenda no calendário do celular">
      <p className="text-sm text-sand-600">
        Assine a agenda <b>uma vez</b> e todos os compromissos aparecem sozinhos no calendário do celular, <b>com o alarme do próprio celular</b>. O que for criado ou
        mudado aqui é atualizado lá automaticamente.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-sand-200 p-4">
          <p className="mb-2 font-semibold">iPhone</p>
          <ol className="mb-3 list-decimal space-y-1 pl-4 text-sm text-sand-600">
            <li>Abra esta tela no iPhone.</li>
            <li>Toque no botão abaixo e confirme <b>Assinar</b>.</li>
          </ol>
          <a href={webcal} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600">
            <CalendarPlus className="size-4" /> Assinar no iPhone
          </a>
          <p className="mt-2 text-xs text-sand-500">Atualiza a cada 15 minutos a 1 hora (Ajustes → Calendário → Contas → Buscar).</p>
        </div>
        <div className="rounded-xl border border-sand-200 p-4">
          <p className="mb-2 font-semibold">Android (Google Agenda)</p>
          <ol className="mb-3 list-decimal space-y-1 pl-4 text-sm text-sand-600">
            <li>Copie o link abaixo.</li>
            <li>
              No computador, abra{' '}
              <a href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl" target="_blank" rel="noreferrer" className="font-medium text-brand-600 underline">
                Google Agenda → Adicionar por URL
              </a>{' '}
              e cole.
            </li>
            <li>Aparece no celular em alguns minutos.</li>
          </ol>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              navigator.clipboard.writeText(url)
              toast('Link copiado')
            }}
          >
            <Copy className="size-4" /> Copiar link
          </Button>
          <p className="mt-2 text-xs text-sand-500">O Google atualiza agendas assinadas a cada poucas horas. Para algo urgente, use "No celular" no compromisso.</p>
        </div>
      </div>

      <div className="mt-5 rounded-lg bg-sand-50 p-3">
        <p className="mb-1 text-xs font-medium text-sand-500">Link secreto da agenda: não compartilhe com quem não deve ver os compromissos</p>
        <p className="break-all font-mono text-xs text-sand-700">{url || '…'}</p>
        <button onClick={trocar} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-sand-600 hover:text-red-600">
          <RefreshCw className="size-3" /> Gerar link novo (se vazou)
        </button>
      </div>
    </Modal>
  )
}
