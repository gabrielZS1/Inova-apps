import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, FileText, Printer, MessageCircle, CheckCircle2, XCircle, Trash2, Search, HardHat, Calendar, Send } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, data, hojeSP, telefone as fmtTel } from '../lib/format'
import { imprimir, esc, moeda } from '../lib/imprimir'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Badge, cx } from '../components/ui'
import { useToast } from '../components/toast'
import { whatsapp } from './Fornecedores'

export const STATUS_ORC = {
  a_fazer: { label: 'A fazer', tone: 'amber' },
  enviado: { label: 'Enviado', tone: 'blue' },
  aprovado: { label: 'Aprovado', tone: 'green' },
  recusado: { label: 'Recusado', tone: 'neutral' },
}
const UNIDADES = ['un', 'm²', 'm', 'm³', 'kg', 'sc', 'h', 'dia', 'vb']
const SELECT = '*, clientes(id, nome, telefone, documento, email, endereco), obras(id, nome)'

const totalItens = (itens) => itens.reduce((s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0), 0)
const nomeCliente = (o) => o.clientes?.nome || o.cliente_nome || 'Sem cliente'
const telCliente = (o) => o.clientes?.telefone || o.cliente_telefone

export default function Orcamentos() {
  const toast = useToast()
  const nav = useNavigate()
  const [filtro, setFiltro] = useState('abertos')
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState(null)
  const { data: lista, loading, error, reload } = useData(async () => check(await supabase.from('orcamentos').select(SELECT).order('created_at', { ascending: false })))

  const contagem = (s) => (lista || []).filter((o) => o.status === s).length
  const filtrados = (lista || [])
    .filter((o) => (filtro === 'abertos' ? ['a_fazer', 'enviado'].includes(o.status) : filtro === 'todos' ? true : o.status === filtro))
    .filter((o) => !busca || `${o.numero} ${o.titulo} ${nomeCliente(o)} ${o.endereco ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  const mudarStatus = async (o, status) => {
    const extra = status === 'enviado' ? { enviado_em: new Date().toISOString() } : ['aprovado', 'recusado'].includes(status) ? { respondido_em: new Date().toISOString() } : {}
    check(await supabase.from('orcamentos').update({ status, ...extra }).eq('id', o.id))
    reload()
  }

  const aprovar = async (o) => {
    if (!confirm(`Aprovar o orçamento nº ${o.numero} (${brl(o.total)}) e criar a obra "${o.titulo}"?`)) return
    try {
      let clienteId = o.cliente_id
      if (!clienteId && o.cliente_nome) {
        const c = check(await supabase.from('clientes').insert({ nome: o.cliente_nome, telefone: o.cliente_telefone, endereco: o.endereco }).select('id').single())
        clienteId = c.id
      }
      const descricao = [o.itens.map((i) => `• ${i.descricao} — ${i.quantidade} ${i.unidade}`).join('\n'), o.observacoes].filter(Boolean).join('\n\n')
      const obra = check(
        await supabase
          .from('obras')
          .insert({ nome: o.titulo, cliente_id: clienteId, endereco: o.endereco, valor_orcado: o.total, descricao, status: 'em_andamento', data_inicio: hojeSP() })
          .select('id')
          .single(),
      )
      check(await supabase.from('orcamentos').update({ status: 'aprovado', respondido_em: new Date().toISOString(), obra_id: obra.id, cliente_id: clienteId }).eq('id', o.id))
      toast('Orçamento aprovado e obra criada!')
      nav(`/obras/${obra.id}`)
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  const excluir = async (o) => {
    if (!confirm(`Excluir o orçamento nº ${o.numero}?`)) return
    check(await supabase.from('orcamentos').delete().eq('id', o.id))
    reload()
  }

  return (
    <>
      <PageHeader
        title="Orçamentos"
        subtitle="Visitas a fazer, orçamentos enviados e os que viraram obra."
        actions={
          <Button onClick={() => setEditando({})}>
            <Plus className="size-4" /> Novo orçamento
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[
          ['abertos', `Em aberto (${contagem('a_fazer') + contagem('enviado')})`],
          ['a_fazer', `A fazer (${contagem('a_fazer')})`],
          ['enviado', `Enviados (${contagem('enviado')})`],
          ['aprovado', `Aprovados (${contagem('aprovado')})`],
          ['recusado', `Recusados (${contagem('recusado')})`],
          ['todos', 'Todos'],
        ].map(([v, t]) => (
          <button
            key={v}
            onClick={() => setFiltro(v)}
            className={cx('rounded-full border px-3 py-1 text-sm font-medium', filtro === v ? 'border-brand-500 bg-brand-500 text-white' : 'border-sand-300 bg-white text-sand-700 hover:bg-sand-50')}
          >
            {t}
          </button>
        ))}
        <div className="relative w-full min-w-0 sm:ml-auto sm:w-56">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" maxLength={60} className="h-9 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none" />
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !lista ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <Card>
          <Empty
            icon={FileText}
            title={lista?.length ? 'Nada neste filtro' : 'Nenhum orçamento ainda'}
            text="Cadastre aqui as visitas para orçar e monte o orçamento com os itens. Dá para gerar PDF e mandar pelo WhatsApp."
            action={
              <Button onClick={() => setEditando({})}>
                <Plus className="size-4" /> Novo orçamento
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((o) => {
            const st = STATUS_ORC[o.status]
            const vencido = o.status === 'enviado' && o.validade && o.validade < hojeSP()
            return (
              <Card key={o.id} className="flex flex-col p-4">
                <button onClick={() => setEditando(o)} className="text-left">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-sand-500">Nº {String(o.numero).padStart(4, '0')}</p>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <p className="mt-1 font-semibold leading-snug">{o.titulo}</p>
                  <p className="text-sm text-sand-500">{nomeCliente(o)}</p>
                  <p className="mt-2 text-xl font-semibold tabular">{o.total > 0 ? brl(o.total) : <span className="text-base font-normal text-sand-400">sem valor ainda</span>}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-sand-500">
                    {o.status === 'a_fazer' && o.data_visita && (
                      <span className="flex items-center gap-1">
                        <Calendar className="size-3" /> visita {data(o.data_visita)}
                      </span>
                    )}
                    {o.validade && o.status === 'enviado' && <span className={vencido ? 'font-medium text-red-600' : ''}>{vencido ? 'validade venceu' : 'válido até'} {data(o.validade)}</span>}
                    {o.enviado_em && <span>enviado {data(o.enviado_em)}</span>}
                  </p>
                </button>
                {o.obras && (
                  <Link to={`/obras/${o.obras.id}`} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
                    <HardHat className="size-4" /> Virou a obra {o.obras.nome}
                  </Link>
                )}
                <div className="mt-auto flex flex-wrap gap-1.5 border-t border-sand-100 pt-3">
                  {o.itens.length > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => imprimirOrcamento(o)}>
                      <Printer className="size-4" /> PDF
                    </Button>
                  )}
                  {telCliente(o) && o.itens.length > 0 && (
                    <a
                      href={whatsapp(telCliente(o), mensagemWhats(o))}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => o.status === 'a_fazer' && mudarStatus(o, 'enviado')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="size-4" /> WhatsApp
                    </a>
                  )}
                  {o.status === 'a_fazer' && o.itens.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => mudarStatus(o, 'enviado')}>
                      <Send className="size-4" /> Marcar enviado
                    </Button>
                  )}
                  {['a_fazer', 'enviado'].includes(o.status) && o.itens.length > 0 && (
                    <>
                      <Button size="sm" variant="ghost" className="text-emerald-700" onClick={() => aprovar(o)}>
                        <CheckCircle2 className="size-4" /> Aprovado
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => mudarStatus(o, 'recusado')}>
                        <XCircle className="size-4" /> Recusado
                      </Button>
                    </>
                  )}
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" onClick={() => excluir(o)} aria-label="Excluir" className="hover:text-red-600">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {editando && <OrcamentoModal inicial={editando} onClose={() => setEditando(null)} onSaved={reload} />}
    </>
  )
}

function OrcamentoModal({ inicial, onClose, onSaved }) {
  const toast = useToast()
  const editando = Boolean(inicial.id)
  const [f, setF] = useState(() => ({
    titulo: inicial.titulo ?? '',
    cliente_id: inicial.cliente_id ?? '',
    cliente_nome: inicial.cliente_nome ?? '',
    cliente_telefone: inicial.cliente_telefone ?? '',
    endereco: inicial.endereco ?? '',
    status: inicial.status ?? 'a_fazer',
    data_visita: inicial.data_visita ?? '',
    validade: inicial.validade ?? new Date(Date.now() + 15 * 864e5).toLocaleDateString('en-CA'),
    itens: inicial.itens?.length ? inicial.itens : [{ descricao: '', quantidade: 1, unidade: 'un', valor_unitario: '' }],
    desconto: inicial.desconto ?? '',
    prazo_execucao: inicial.prazo_execucao ?? '',
    condicoes_pagamento: inicial.condicoes_pagamento ?? '',
    observacoes: inicial.observacoes ?? '',
  }))
  const [clienteNovo, setClienteNovo] = useState(Boolean(inicial.cliente_nome && !inicial.cliente_id))
  const [salvando, setSalvando] = useState(false)
  const set = (k, fmt) => (e) => setF((s) => ({ ...s, [k]: fmt ? fmt(e.target.value) : e.target.value }))
  const { data: clientes } = useData(async () => check(await supabase.from('clientes').select('id, nome, endereco').order('nome')))

  const setItem = (i, k, v) => setF((s) => ({ ...s, itens: s.itens.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }))
  const addItem = () => setF((s) => ({ ...s, itens: [...s.itens, { descricao: '', quantidade: 1, unidade: 'un', valor_unitario: '' }] }))
  const delItem = (i) => setF((s) => ({ ...s, itens: s.itens.filter((_, j) => j !== i) }))

  const subtotal = totalItens(f.itens)
  const total = Math.max(0, subtotal - (Number(f.desconto) || 0))

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    const itens = f.itens
      .filter((i) => i.descricao.trim())
      .map((i) => ({ descricao: i.descricao.trim(), quantidade: Number(i.quantidade) || 0, unidade: i.unidade, valor_unitario: Number(i.valor_unitario) || 0 }))
    const payload = {
      titulo: f.titulo.trim(),
      cliente_id: clienteNovo ? null : f.cliente_id || null,
      cliente_nome: clienteNovo ? f.cliente_nome.trim() || null : null,
      cliente_telefone: clienteNovo ? f.cliente_telefone || null : null,
      endereco: f.endereco.trim() || null,
      status: f.status,
      data_visita: f.data_visita || null,
      validade: f.validade || null,
      itens,
      desconto: Number(f.desconto) || 0,
      total: Math.round(Math.max(0, totalItens(itens) - (Number(f.desconto) || 0)) * 100) / 100,
      prazo_execucao: f.prazo_execucao.trim() || null,
      condicoes_pagamento: f.condicoes_pagamento.trim() || null,
      observacoes: f.observacoes.trim() || null,
    }
    try {
      if (editando) check(await supabase.from('orcamentos').update(payload).eq('id', inicial.id))
      else check(await supabase.from('orcamentos').insert(payload))
      toast('Orçamento salvo')
      onSaved()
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
      title={editando ? `Orçamento nº ${String(inicial.numero).padStart(4, '0')}` : 'Novo orçamento'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="orc-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="orc-form" onSubmit={salvar} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="O que vai ser feito" required maxLength={120} placeholder="Ex.: Reforma do banheiro" value={f.titulo} onChange={set('titulo')} className="sm:col-span-2" />
          {clienteNovo ? (
            <>
              <Input label="Nome do cliente" maxLength={120} value={f.cliente_nome} onChange={set('cliente_nome')} />
              <Input label="Telefone / WhatsApp" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 00000-0000" value={f.cliente_telefone} onChange={set('cliente_telefone', fmtTel)} />
            </>
          ) : (
            <Select
              label="Cliente"
              value={f.cliente_id}
              onChange={(e) => {
                const c = clientes?.find((x) => x.id === e.target.value)
                setF((s) => ({ ...s, cliente_id: e.target.value, endereco: s.endereco || c?.endereco || '' }))
              }}
              className="sm:col-span-2"
            >
              <option value="">— Escolha —</option>
              {clientes?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          )}
          <button type="button" onClick={() => setClienteNovo((v) => !v)} className="-mt-2 text-left text-sm font-medium text-brand-600 hover:underline sm:col-span-2">
            {clienteNovo ? 'Escolher um cliente já cadastrado' : '+ Cliente que ainda não está cadastrado'}
          </button>
          <Input label="Endereço da obra" maxLength={200} value={f.endereco} onChange={set('endereco')} className="sm:col-span-2" />
          <Select label="Situação" value={f.status} onChange={set('status')}>
            {Object.entries(STATUS_ORC).map(([v, s]) => (
              <option key={v} value={v}>
                {s.label}
              </option>
            ))}
          </Select>
          <Input label="Dia da visita" type="date" value={f.data_visita} onChange={set('data_visita')} />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-sand-500">Itens / serviços</p>
          <div className="flex flex-col gap-3">
            {f.itens.map((it, i) => (
              <div key={i} className="rounded-xl border border-sand-200 p-3">
                <div className="flex items-start gap-2">
                  <Input aria-label="Descrição" placeholder="Ex.: Assentamento de porcelanato" maxLength={200} value={it.descricao} onChange={(e) => setItem(i, 'descricao', e.target.value)} className="flex-1" />
                  <button type="button" onClick={() => delItem(i)} className="mt-2 rounded p-1 text-sand-400 hover:bg-red-50 hover:text-red-600" aria-label="Remover item">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-[1fr_5.5rem_1fr] gap-2 sm:grid-cols-[7rem_6rem_9rem_1fr]">
                  <Input aria-label="Quantidade" type="number" step="0.01" min="0" placeholder="Qtd." value={it.quantidade} onChange={(e) => setItem(i, 'quantidade', e.target.value)} />
                  <Select aria-label="Unidade" value={it.unidade} onChange={(e) => setItem(i, 'unidade', e.target.value)}>
                    {UNIDADES.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </Select>
                  <Input aria-label="Valor unitário" type="number" step="0.01" min="0" placeholder="R$ unit." value={it.valor_unitario} onChange={(e) => setItem(i, 'valor_unitario', e.target.value)} />
                  <p className="col-span-3 self-center text-right text-sm font-semibold tabular sm:col-span-1">{brl((Number(it.quantidade) || 0) * (Number(it.valor_unitario) || 0))}</p>
                </div>
              </div>
            ))}
          </div>
          <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={addItem}>
            <Plus className="size-4" /> Adicionar item
          </Button>

          <div className="mt-4 ml-auto flex max-w-xs flex-col gap-2 rounded-xl bg-sand-50 p-3 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular">{brl(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Desconto (R$)</span>
              <input type="number" step="0.01" min="0" value={f.desconto} onChange={set('desconto')} placeholder="0,00" className="h-8 w-28 min-w-0 rounded-lg border border-sand-300 bg-white px-2 text-right tabular" />
            </div>
            <div className="flex justify-between border-t border-sand-200 pt-2 text-base font-bold">
              <span>Total</span>
              <span className="tabular">{brl(total)}</span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Prazo de execução" maxLength={80} placeholder="Ex.: 20 dias úteis" value={f.prazo_execucao} onChange={set('prazo_execucao')} />
          <Input label="Validade do orçamento" type="date" value={f.validade} onChange={set('validade')} />
          <Textarea label="Condições de pagamento" rows={2} maxLength={500} placeholder="Ex.: 40% de entrada, 30% na metade, 30% na entrega" value={f.condicoes_pagamento} onChange={set('condicoes_pagamento')} className="sm:col-span-2" />
          <Textarea label="Observações" rows={2} placeholder="O que não está incluso, materiais por conta do cliente…" value={f.observacoes} onChange={set('observacoes')} className="sm:col-span-2" />
        </div>
      </form>
    </Modal>
  )
}

function mensagemWhats(o) {
  const nome = nomeCliente(o).split(' ')[0]
  return [
    `Olá, ${nome}! Aqui é da *Inova Empreiteira*.`,
    `Segue o orçamento nº ${String(o.numero).padStart(4, '0')} — *${o.titulo}*:`,
    '',
    ...o.itens.map((i) => `• ${i.descricao} (${i.quantidade} ${i.unidade})`),
    '',
    o.desconto > 0 ? `Desconto: ${brl(o.desconto)}` : null,
    `*Total: ${brl(o.total)}*`,
    o.prazo_execucao ? `Prazo: ${o.prazo_execucao}` : null,
    o.condicoes_pagamento ? `Pagamento: ${o.condicoes_pagamento}` : null,
    o.validade ? `Válido até ${data(o.validade)}.` : null,
    '',
    'Qualquer dúvida, estamos à disposição!',
  ]
    .filter((x) => x !== null)
    .join('\n')
}

function imprimirOrcamento(o) {
  const c = o.clientes
  imprimir(
    `Orçamento nº ${String(o.numero).padStart(4, '0')}`,
    `<div class="box grid">
      <div><span class="muted">Cliente</span><br><b>${esc(nomeCliente(o))}</b>${c?.documento ? `<br>${esc(c.documento)}` : ''}${telCliente(o) ? `<br>${esc(telCliente(o))}` : ''}${c?.email ? `<br>${esc(c.email)}` : ''}</div>
      <div><span class="muted">Serviço</span><br><b>${esc(o.titulo)}</b>${o.endereco ? `<br>${esc(o.endereco)}` : ''}</div>
    </div>
    <h2>Itens</h2>
    <table><thead><tr><th>Descrição</th><th class="num">Qtd.</th><th class="num">Valor unit.</th><th class="num">Subtotal</th></tr></thead><tbody>
    ${o.itens.map((i) => `<tr><td>${esc(i.descricao)}</td><td class="num">${Number(i.quantidade).toLocaleString('pt-BR')} ${esc(i.unidade)}</td><td class="num">${moeda(i.valor_unitario)}</td><td class="num">${moeda(i.quantidade * i.valor_unitario)}</td></tr>`).join('')}
    ${o.desconto > 0 ? `<tr><td colspan="3" class="num">Desconto</td><td class="num">− ${moeda(o.desconto)}</td></tr>` : ''}
    <tr class="total"><td colspan="3" class="num">Total</td><td class="num">${moeda(o.total)}</td></tr></tbody></table>
    ${o.prazo_execucao || o.condicoes_pagamento || o.validade ? '<h2>Condições</h2>' : ''}
    ${o.prazo_execucao ? `<p><b>Prazo de execução:</b> ${esc(o.prazo_execucao)}</p>` : ''}
    ${o.condicoes_pagamento ? `<p><b>Pagamento:</b> ${esc(o.condicoes_pagamento)}</p>` : ''}
    ${o.validade ? `<p><b>Validade:</b> este orçamento vale até ${new Date(o.validade + 'T12:00').toLocaleDateString('pt-BR')}.</p>` : ''}
    ${o.observacoes ? `<h2>Observações</h2><p>${esc(o.observacoes).replace(/\n/g, '<br>')}</p>` : ''}
    <div class="assin"><div>Inova Empreiteira</div><div>${esc(nomeCliente(o))} — de acordo</div></div>`,
  )
}

