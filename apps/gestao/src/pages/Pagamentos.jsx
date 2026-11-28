import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Plus, HandCoins, Wallet, Trash2, Printer, CheckCircle2, Receipt, CalendarRange } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, data, hojeSP } from '../lib/format'
import { periodosSugeridos, calcularBase } from '../lib/folha'
import { imprimir, esc, moeda, porExtenso } from '../lib/imprimir'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Badge, Tabs, Avatar, cx } from '../components/ui'
import { useToast } from '../components/toast'

export const FORMAS = ['Pix', 'Dinheiro', 'Transferência']
const PERIODICIDADE = { mensal: 'Mensal', quinzenal: 'Quinzenal', semanal: 'Semanal' }

export default function Pagamentos() {
  const [aba, setAba] = useState('vales')
  const [novoVale, setNovoVale] = useState(false)
  const { data: colabs } = useData(async () =>
    check(await supabase.from('colaboradores').select('id, nome, cpf, funcao, salario, tipo_salario, periodicidade_pagamento, chave_pix, ativo').eq('ativo', true).order('nome')),
  )
  const vales = useData(async () =>
    check(await supabase.from('vales').select('*, colaboradores(nome)').or(`pagamento_id.is.null,data.gte.${new Date(Date.now() - 60 * 864e5).toLocaleDateString('en-CA')}`).order('data', { ascending: false })),
  )
  const pendentes = (vales.data || []).filter((v) => !v.pagamento_id)

  return (
    <>
      <PageHeader
        title="Pagamentos"
        subtitle="Vales (dinheiro adiantado) e pagamento da equipe."
        actions={
          <Button onClick={() => setNovoVale(true)}>
            <HandCoins className="size-4" /> Dar vale
          </Button>
        }
      />
      <Tabs
        value={aba}
        onChange={setAba}
        tabs={[
          { value: 'vales', label: 'Vales', count: pendentes.length },
          { value: 'folha', label: 'Fazer pagamento' },
          { value: 'historico', label: 'Pagos' },
        ]}
      />
      {aba === 'vales' && <Vales estado={vales} onNovo={() => setNovoVale(true)} />}
      {aba === 'folha' && <Folha colabs={colabs} onPago={vales.reload} />}
      {aba === 'historico' && <Historico onMudou={vales.reload} />}
      {novoVale && <ValeModal colabs={colabs} onClose={() => setNovoVale(false)} onSaved={vales.reload} />}
    </>
  )
}

/* ------------------------------ Vales ------------------------------ */
function Vales({ estado, onNovo }) {
  const toast = useToast()
  const { data: lista, loading, error, reload } = estado
  const pendentes = (lista || []).filter((v) => !v.pagamento_id)
  const descontados = (lista || []).filter((v) => v.pagamento_id)
  const porColab = Object.values(
    pendentes.reduce((acc, v) => {
      const g = (acc[v.colaborador_id] ??= { id: v.colaborador_id, nome: v.colaboradores?.nome, total: 0, itens: [] })
      g.total += Number(v.valor)
      g.itens.push(v)
      return acc
    }, {}),
  ).sort((a, b) => b.total - a.total)
  const totalGeral = pendentes.reduce((s, v) => s + Number(v.valor), 0)

  const apagar = async (v) => {
    if (!confirm(`Apagar o vale de ${brl(v.valor)} de ${v.colaboradores?.nome}?`)) return
    try {
      check(await supabase.from('vales').delete().eq('id', v.id))
      reload()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  if (loading && !lista) return <Loading />
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm text-sand-500">Vales a descontar no próximo pagamento</p>
          <p className="text-2xl font-semibold tabular">{brl(totalGeral)}</p>
        </div>
        <Button onClick={onNovo}>
          <Plus className="size-4" /> Dar vale
        </Button>
      </Card>

      {porColab.length === 0 ? (
        <Card>
          <Empty icon={HandCoins} title="Nenhum vale em aberto" text="Quando alguém pedir dinheiro antes do dia do pagamento, registre aqui. O valor é descontado sozinho no pagamento." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {porColab.map((g) => (
            <Card key={g.id}>
              <div className="flex items-center gap-3 border-b border-sand-100 px-4 py-3">
                <Avatar nome={g.nome} />
                <p className="min-w-0 flex-1 truncate font-semibold">{g.nome}</p>
                <p className="font-semibold tabular text-amber-700">{brl(g.total)}</p>
              </div>
              <ul className="divide-y divide-sand-100">
                {g.itens.map((v) => (
                  <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="w-20 shrink-0 tabular text-sand-500">{data(v.data)}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {v.motivo || 'Vale'}
                      {v.forma && <span className="text-sand-400"> · {v.forma}</span>}
                    </span>
                    <span className="font-medium tabular">{brl(v.valor)}</span>
                    <button onClick={() => apagar(v)} className="rounded p-1 text-sand-400 hover:bg-red-50 hover:text-red-600" aria-label="Apagar vale">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {descontados.length > 0 && (
        <Card className="mt-6">
          <h3 className="border-b border-sand-100 px-4 py-3 text-sm font-semibold text-sand-600">Já descontados (últimos 60 dias)</h3>
          <ul className="divide-y divide-sand-100">
            {descontados.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 text-sm text-sand-600">
                <span className="w-20 shrink-0 tabular">{data(v.data)}</span>
                <span className="min-w-0 flex-1 truncate">
                  {v.colaboradores?.nome} {v.motivo && <span className="text-sand-400">· {v.motivo}</span>}
                </span>
                <span className="tabular">{brl(v.valor)}</span>
                <CheckCircle2 className="size-4 text-emerald-600" aria-label="Descontado" />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}

function ValeModal({ colabs, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ colaborador_id: '', valor: '', data: hojeSP(), forma: 'Pix', motivo: '' })
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const colab = colabs?.find((c) => c.id === f.colaborador_id)

  const salvar = async (e) => {
    e.preventDefault()
    if (!(Number(f.valor) > 0)) return toast('Informe o valor', 'erro')
    setSalvando(true)
    try {
      check(await supabase.from('vales').insert({ ...f, valor: Number(f.valor), motivo: f.motivo.trim() || null }))
      toast('Vale registrado. Vai ser descontado no pagamento.')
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
      onClose={onClose}
      title="Dar vale (adiantamento)"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="vale-form" loading={salvando}>
            Registrar vale
          </Button>
        </>
      }
    >
      <form id="vale-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Select label="Para quem" required value={f.colaborador_id} onChange={set('colaborador_id')} className="sm:col-span-2">
          <option value="">Escolha…</option>
          {colabs?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
        <Input label="Valor (R$)" type="number" inputMode="decimal" step="0.01" min="0.01" max="100000" required value={f.valor} onChange={set('valor')} />
        <Input label="Dia" type="date" required value={f.data} onChange={set('data')} />
        <Select label="Como foi pago" value={f.forma} onChange={set('forma')}>
          {FORMAS.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
        <Input label="Motivo (opcional)" maxLength={100} placeholder="Ex.: remédio, conta de luz" value={f.motivo} onChange={set('motivo')} />
        {colab?.chave_pix && f.forma === 'Pix' && (
          <p className="rounded-lg bg-sand-50 px-3 py-2 text-sm sm:col-span-2">
            Pix de {colab.nome.split(' ')[0]}: <b className="select-all">{colab.chave_pix}</b>
          </p>
        )}
      </form>
    </Modal>
  )
}

/* ------------------------------ Folha ------------------------------ */
function Folha({ colabs, onPago }) {
  const periodos = useMemo(() => periodosSugeridos(), [])
  const [pid, setPid] = useState('q_atual')
  const [custom, setCustom] = useState({ ini: periodos[0].ini, fim: periodos[0].fim })
  const [pagando, setPagando] = useState(null)
  const per = pid === 'custom' ? { id: 'custom', tipo: null, ...custom } : periodos.find((p) => p.id === pid)

  const { data: d, loading, reload } = useData(async () => {
    const [regs, vales, pagos] = await Promise.all([
      supabase.from('ponto_registros').select('colaborador_id, tipo, registrado_em').gte('registrado_em', new Date(`${per.ini}T00:00:00`).toISOString()).lte('registrado_em', new Date(`${per.fim}T23:59:59`).toISOString()),
      supabase.from('vales').select('*').is('pagamento_id', null).lte('data', per.fim).order('data'),
      supabase.from('pagamentos').select('*').eq('periodo_inicio', per.ini).eq('periodo_fim', per.fim),
    ])
    return { regs: check(regs), vales: check(vales), pagos: check(pagos) }
  }, [per.ini, per.fim])

  const lista = (colabs || []).filter((c) => !per.tipo || c.periodicidade_pagamento === per.tipo)
  const outros = (colabs || []).length - lista.length

  return (
    <>
      <Card className="mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <Select label="Período" value={pid} onChange={(e) => setPid(e.target.value)} className={pid === 'custom' ? '' : 'sm:col-span-3'}>
          {periodos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.rotulo}
            </option>
          ))}
          <option value="custom">Escolher datas…</option>
        </Select>
        {pid === 'custom' && (
          <>
            <Input label="De" type="date" value={custom.ini} onChange={(e) => setCustom((s) => ({ ...s, ini: e.target.value }))} />
            <Input label="Até" type="date" value={custom.fim} onChange={(e) => setCustom((s) => ({ ...s, fim: e.target.value }))} />
          </>
        )}
      </Card>
      {per.tipo && (
        <p className="mb-3 flex items-center gap-1.5 text-sm text-sand-500">
          <CalendarRange className="size-4" /> Mostrando quem recebe <b>{PERIODICIDADE[per.tipo].toLowerCase()}</b>.
          {outros > 0 && ` ${outros} pessoa(s) recebem em outro período.`}
        </p>
      )}

      {loading && !d ? (
        <Loading />
      ) : lista.length === 0 ? (
        <Card>
          <Empty icon={Wallet} title="Ninguém recebe neste tipo de período" text="Confira em Equipe → ficha do colaborador → “Recebe” (mensal, quinzenal ou semanal)." />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {lista.map((c) => {
            const calc = calcularBase(c, d.regs.filter((r) => r.colaborador_id === c.id), per.tipo || c.periodicidade_pagamento)
            const valesC = d.vales.filter((v) => v.colaborador_id === c.id)
            const totalVales = valesC.reduce((s, v) => s + Number(v.valor), 0)
            const pago = d.pagos.find((p) => p.colaborador_id === c.id)
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar nome={c.nome} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.nome}</p>
                    <p className="text-xs text-sand-500">{calc.explicacao}</p>
                  </div>
                  {pago && <Badge tone="green">Pago {data(pago.pago_em)}</Badge>}
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-lg bg-sand-50 p-2">
                    <dt className="text-xs text-sand-500">Valor</dt>
                    <dd className="font-medium tabular">{brl(pago ? pago.valor_base + pago.extras : calc.base)}</dd>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-2">
                    <dt className="text-xs text-amber-800">Vales</dt>
                    <dd className="font-medium tabular text-amber-800">− {brl(pago ? pago.vales_total : totalVales)}</dd>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2">
                    <dt className="text-xs text-emerald-800">A pagar</dt>
                    <dd className="font-semibold tabular text-emerald-800">{brl(pago ? pago.valor_liquido : Math.max(0, calc.base - totalVales))}</dd>
                  </div>
                </dl>
                {!pago && (
                  <Button className="mt-3 w-full" onClick={() => setPagando({ colab: c, calc, vales: valesC })}>
                    <Wallet className="size-4" /> Pagar
                  </Button>
                )}
                {pago && (
                  <Button variant="secondary" className="mt-3 w-full" onClick={() => imprimirRecibo(pago, c)}>
                    <Printer className="size-4" /> Recibo
                  </Button>
                )}
              </Card>
            )
          })}
        </div>
      )}
      {pagando && (
        <PagarModal
          {...pagando}
          periodo={per}
          onClose={() => setPagando(null)}
          onPago={() => {
            reload()
            onPago()
          }}
        />
      )}
    </>
  )
}

function PagarModal({ colab, calc, vales, periodo, onClose, onPago }) {
  const toast = useToast()
  const [base, setBase] = useState(String(calc.base))
  const [extras, setExtras] = useState('')
  const [descontos, setDescontos] = useState('')
  const [marcados, setMarcados] = useState(() => new Set(vales.map((v) => v.id)))
  const [forma, setForma] = useState('Pix')
  const [dia, setDia] = useState(hojeSP())
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)

  const totalVales = vales.filter((v) => marcados.has(v.id)).reduce((s, v) => s + Number(v.valor), 0)
  const liquido = Math.round(((Number(base) || 0) + (Number(extras) || 0) - (Number(descontos) || 0) - totalVales) * 100) / 100

  const pagar = async (e) => {
    e.preventDefault()
    if (liquido < 0 && !confirm(`Os vales passam do valor a receber. O valor a pagar fica ${brl(liquido)} (negativo). Continuar mesmo assim?`)) return
    setSalvando(true)
    try {
      const p = check(
        await supabase
          .from('pagamentos')
          .insert({
            colaborador_id: colab.id,
            periodo_inicio: periodo.ini,
            periodo_fim: periodo.fim,
            dias_trabalhados: calc.diasTrabalhados,
            horas: calc.horas,
            valor_base: Number(base) || 0,
            extras: Number(extras) || 0,
            descontos: Number(descontos) || 0,
            vales_total: totalVales,
            valor_liquido: Math.max(0, liquido),
            pago_em: dia,
            forma,
            observacoes: obs.trim() || null,
          })
          .select()
          .single(),
      )
      if (marcados.size) check(await supabase.from('vales').update({ pagamento_id: p.id }).in('id', [...marcados]))
      toast('Pagamento registrado')
      onPago()
      onClose()
      if (confirm('Imprimir o recibo agora?')) imprimirRecibo({ ...p, vales_lista: vales.filter((v) => marcados.has(v.id)) }, colab)
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Pagar ${colab.nome.split(' ')[0]}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="pagar-form" loading={salvando}>
            Confirmar pagamento
          </Button>
        </>
      }
    >
      <form id="pagar-form" onSubmit={pagar} className="flex flex-col gap-4">
        <p className="text-sm text-sand-500">
          Período {data(periodo.ini)} a {data(periodo.fim)} · {calc.diasTrabalhados} dia(s) com ponto · {calc.horas.toLocaleString('pt-BR')} h
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Valor do período" type="number" step="0.01" min="0" value={base} onChange={(e) => setBase(e.target.value)} hint={calc.explicacao} />
          <Input label="+ Extras" type="number" step="0.01" min="0" placeholder="0,00" value={extras} onChange={(e) => setExtras(e.target.value)} hint="Hora extra, bônus" />
          <Input label="− Descontos" type="number" step="0.01" min="0" placeholder="0,00" value={descontos} onChange={(e) => setDescontos(e.target.value)} hint="Falta, quebra…" />
        </div>

        {vales.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 text-sm font-semibold text-amber-900">Vales a descontar</p>
            <ul className="flex flex-col gap-1.5">
              {vales.map((v) => (
                <li key={v.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-500"
                      checked={marcados.has(v.id)}
                      onChange={() =>
                        setMarcados((s) => {
                          const n = new Set(s)
                          n.has(v.id) ? n.delete(v.id) : n.add(v.id)
                          return n
                        })
                      }
                    />
                    <span className="tabular">{data(v.data)}</span>
                    <span className="min-w-0 flex-1 truncate text-sand-600">{v.motivo || 'Vale'}</span>
                    <span className="font-medium tabular">{brl(v.valor)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3">
          <span className="font-medium text-emerald-900">Valor a pagar</span>
          <span className={cx('text-2xl font-bold tabular', liquido < 0 ? 'text-red-600' : 'text-emerald-800')}>{brl(liquido)}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Forma" value={forma} onChange={(e) => setForma(e.target.value)}>
            {FORMAS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          <Input label="Dia do pagamento" type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </div>
        {forma === 'Pix' && colab.chave_pix && (
          <p className="rounded-lg bg-sand-50 px-3 py-2 text-sm">
            Chave Pix: <b className="select-all">{colab.chave_pix}</b>
          </p>
        )}
        <Textarea label="Observação (opcional)" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: desconto de 1 falta no dia 10" />
      </form>
    </Modal>
  )
}

/* ------------------------------ Histórico ------------------------------ */
function Historico({ onMudou }) {
  const toast = useToast()
  const { data: lista, loading, reload } = useData(async () =>
    check(await supabase.from('pagamentos').select('*, colaboradores(nome, cpf, funcao), vales(data, valor, motivo)').order('pago_em', { ascending: false }).limit(100)),
  )

  const desfazer = async (p) => {
    if (!confirm(`Desfazer o pagamento de ${brl(p.valor_liquido)} para ${p.colaboradores?.nome}? Os vales voltam a ficar em aberto.`)) return
    try {
      check(await supabase.from('pagamentos').delete().eq('id', p.id))
      toast('Pagamento desfeito')
      reload()
      onMudou()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  if (loading && !lista) return <Loading />
  if (!lista?.length)
    return (
      <Card>
        <Empty icon={Receipt} title="Nenhum pagamento registrado ainda" />
      </Card>
    )
  return (
    <Card>
      <ul className="divide-y divide-sand-100">
        {lista.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate font-medium">{p.colaboradores?.nome}</p>
              <p className="text-xs text-sand-500">
                {data(p.periodo_inicio)} a {data(p.periodo_fim)} · pago {data(p.pago_em)}
                {p.forma && ` · ${p.forma}`}
                {p.vales_total > 0 && ` · vales ${brl(p.vales_total)}`}
              </p>
            </div>
            <span className="font-semibold tabular">{brl(p.valor_liquido)}</span>
            <div className="flex gap-1">
              <Button size="sm" variant="secondary" onClick={() => imprimirRecibo({ ...p, vales_lista: p.vales }, p.colaboradores)}>
                <Printer className="size-4" /> Recibo
              </Button>
              <Button size="sm" variant="ghost" onClick={() => desfazer(p)} aria-label="Desfazer pagamento" className="hover:text-red-600">
                <Trash2 className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="border-t border-sand-100 px-4 py-3 text-xs text-sand-500">
        Cada pagamento e vale também aparece no <Link to="/financeiro" className="font-medium text-brand-600 underline">Financeiro</Link> como saída.
      </p>
    </Card>
  )
}

function imprimirRecibo(p, colab) {
  const vales = p.vales_lista || []
  const linhas = [
    ['Valor do período', p.valor_base],
    p.extras > 0 && ['+ Extras', p.extras],
    p.descontos > 0 && ['− Descontos', -p.descontos],
    ...vales.map((v) => [`− Vale ${new Date(v.data + 'T12:00').toLocaleDateString('pt-BR')}${v.motivo ? ` (${v.motivo})` : ''}`, -v.valor]),
  ].filter(Boolean)
  if (!vales.length && p.vales_total > 0) linhas.push(['− Vales', -p.vales_total])

  imprimir(
    'Recibo de pagamento',
    `<div class="box"><div class="grid">
      <div><span class="muted">Colaborador</span><br><b>${esc(colab?.nome)}</b>${colab?.cpf ? `<br>CPF ${esc(colab.cpf)}` : ''}</div>
      <div><span class="muted">Período</span><br><b>${new Date(p.periodo_inicio + 'T12:00').toLocaleDateString('pt-BR')} a ${new Date(p.periodo_fim + 'T12:00').toLocaleDateString('pt-BR')}</b><br>${p.dias_trabalhados ?? '—'} dia(s) · ${Number(p.horas || 0).toLocaleString('pt-BR')} h</div>
    </div></div>
    <h2>Discriminação</h2>
    <table>${linhas.map(([t, v]) => `<tr><td>${esc(t)}</td><td class="num">${moeda(v)}</td></tr>`).join('')}
    <tr class="total"><td>Valor recebido</td><td class="num">${moeda(p.valor_liquido)}</td></tr></table>
    <p style="margin-top:18px">Recebi de <b>Inova Empreiteira</b> a quantia de <b>${moeda(p.valor_liquido)}</b> (${esc(porExtenso(Number(p.valor_liquido)))}),
    referente ao meu trabalho no período acima, pago em ${new Date(p.pago_em + 'T12:00').toLocaleDateString('pt-BR')}${p.forma ? ` via ${esc(p.forma)}` : ''}.</p>
    ${p.observacoes ? `<p class="muted">Obs.: ${esc(p.observacoes)}</p>` : ''}
    <div class="assin"><div>${esc(colab?.nome)}</div><div>Inova Empreiteira</div></div>`,
  )
}
