import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowDownCircle, ArrowUpCircle, Scale, Clock3, Search, Check, Pencil, Trash2, Paperclip, HardHat, Wallet, AlertTriangle,
} from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, data, hojeSP } from '../lib/format'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Tabs, cx } from '../components/ui'
import { useToast } from '../components/toast'
import { FORMAS } from './Pagamentos'

export const CATEGORIAS = {
  saida: ['Material', 'Mão de obra', 'Vale / adiantamento', 'Ferramentas e equipamentos', 'Locação de equipamentos', 'Combustível e transporte', 'Alimentação', 'Caçamba / entulho', 'Impostos e taxas', 'Escritório', 'Outros'],
  entrada: ['Recebimento de cliente', 'Sinal de obra', 'Outros'],
}
const SELECT = '*, obras(id, nome), clientes(id, nome), fornecedores(id, nome), colaboradores(id, nome)'

export default function Financeiro() {
  const [mes, setMes] = useState(() => hojeSP().slice(0, 7))
  const [aba, setAba] = useState('movimento')
  const [editando, setEditando] = useState(null)
  const [y, m] = mes.split('-').map(Number)
  const ini = `${mes}-01`
  const fim = new Date(y, m, 0).toLocaleDateString('en-CA')

  const { data: d, loading, error, reload } = useData(async () => {
    const [pagos, pendentes] = await Promise.all([
      supabase.from('lancamentos').select(SELECT).gte('pago_em', ini).lte('pago_em', fim).order('pago_em', { ascending: false }),
      supabase.from('lancamentos').select(SELECT).is('pago_em', null).order('vencimento', { ascending: true, nullsFirst: false }),
    ])
    return { pagos: check(pagos), pendentes: check(pendentes) }
  }, [mes])

  const soma = (arr, tipo) => arr.filter((l) => l.tipo === tipo).reduce((s, l) => s + Number(l.valor), 0)
  const entrou = d ? soma(d.pagos, 'entrada') : 0
  const saiu = d ? soma(d.pagos, 'saida') : 0
  const aReceber = d ? soma(d.pendentes, 'entrada') : 0
  const aPagar = d ? soma(d.pendentes, 'saida') : 0
  const atrasados = (d?.pendentes || []).filter((l) => l.vencimento && l.vencimento < hojeSP())

  return (
    <>
      <PageHeader
        title="Financeiro"
        subtitle="Tudo o que entra e sai: materiais, pagamentos, recebimentos."
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditando({ tipo: 'entrada' })}>
              <ArrowDownCircle className="size-4 text-emerald-600" /> Entrada
            </Button>
            <Button onClick={() => setEditando({ tipo: 'saida' })}>
              <ArrowUpCircle className="size-4" /> Saída
            </Button>
          </>
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-10 rounded-lg border border-sand-300 bg-white px-3" aria-label="Mês" />
      </div>

      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Resumo icone={ArrowDownCircle} tom="green" rotulo="Entrou no mês" valor={entrou} />
        <Resumo icone={ArrowUpCircle} tom="red" rotulo="Saiu no mês" valor={saiu} />
        <Resumo icone={Scale} tom={entrou - saiu >= 0 ? 'green' : 'red'} rotulo="Saldo do mês" valor={entrou - saiu} />
        <Resumo icone={Clock3} tom="amber" rotulo="A pagar / receber" valor={aPagar} extra={aReceber > 0 ? `a receber ${brl(aReceber)}` : null} />
      </div>
      {atrasados.length > 0 && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <AlertTriangle className="size-4 shrink-0" />
          {atrasados.length} conta(s) vencida(s) sem pagar — {brl(atrasados.reduce((s, l) => s + Number(l.valor), 0))}
        </div>
      )}

      <Tabs
        value={aba}
        onChange={setAba}
        tabs={[
          { value: 'movimento', label: 'Movimento do mês' },
          { value: 'pendentes', label: 'A pagar / receber', count: d?.pendentes.length },
          { value: 'categorias', label: 'Por categoria' },
          { value: 'obras', label: 'Por obra' },
        ]}
      />

      {loading && !d ? (
        <Loading />
      ) : aba === 'movimento' ? (
        <ListaLancamentos itens={d.pagos} onEditar={setEditando} reload={reload} vazio="Nada lançado neste mês" />
      ) : aba === 'pendentes' ? (
        <ListaLancamentos itens={d.pendentes} onEditar={setEditando} reload={reload} vazio="Nenhuma conta pendente" />
      ) : aba === 'categorias' ? (
        <PorCategoria itens={d.pagos} />
      ) : (
        <PorObra />
      )}

      {editando && <LancamentoModal inicial={editando} onClose={() => setEditando(null)} onSaved={reload} />}
    </>
  )
}

function Resumo({ icone: Icone, tom, rotulo, valor, extra }) {
  const tons = { green: 'text-emerald-700 bg-emerald-50', red: 'text-red-700 bg-red-50', amber: 'text-amber-700 bg-amber-50' }
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className={cx('grid size-8 place-items-center rounded-lg', tons[tom])}>
          <Icone className="size-4" />
        </span>
        <span className="text-xs text-sand-500 sm:text-sm">{rotulo}</span>
      </div>
      <p className={cx('break-words text-lg font-semibold tabular sm:text-xl', tom === 'red' && valor < 0 && 'text-red-700')}>{brl(valor)}</p>
      {extra && <p className="text-xs text-emerald-700">{extra}</p>}
    </Card>
  )
}

function ListaLancamentos({ itens, onEditar, reload, vazio }) {
  const toast = useToast()
  const [tipo, setTipo] = useState('')
  const [busca, setBusca] = useState('')
  const filtrados = itens
    .filter((l) => !tipo || l.tipo === tipo)
    .filter((l) => !busca || `${l.descricao} ${l.categoria} ${l.obras?.nome ?? ''} ${l.fornecedores?.nome ?? ''} ${l.clientes?.nome ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  const marcarPago = async (l) => {
    check(await supabase.from('lancamentos').update({ pago_em: hojeSP() }).eq('id', l.id))
    toast(l.tipo === 'entrada' ? 'Marcado como recebido' : 'Marcado como pago')
    reload()
  }
  const apagar = async (l) => {
    if (l.origem === 'vale' || l.origem === 'pagamento') return toast('Este lançamento vem de Pagamentos. Apague o vale/pagamento por lá.', 'erro')
    if (!confirm(`Apagar "${l.descricao}" (${brl(l.valor)})?`)) return
    if (l.comprovante_path) await supabase.storage.from('financeiro').remove([l.comprovante_path])
    check(await supabase.from('lancamentos').delete().eq('id', l.id))
    reload()
  }
  const verComprovante = async (l) => {
    const { data: s, error } = await supabase.storage.from('financeiro').createSignedUrl(l.comprovante_path, 300)
    if (error) return toast(error.message, 'erro')
    window.open(s.signedUrl, '_blank')
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-sand-100 p-3">
        <div className="inline-flex rounded-lg bg-sand-200/60 p-1">
          {[
            ['', 'Tudo'],
            ['entrada', 'Entradas'],
            ['saida', 'Saídas'],
          ].map(([v, t]) => (
            <button key={t} onClick={() => setTipo(v)} className={cx('rounded-md px-3 py-1 text-sm font-medium', tipo === v ? 'bg-white shadow-sm' : 'text-sand-600')}>
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar"
            maxLength={60}
            className="h-9 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
      </div>
      {filtrados.length === 0 ? (
        <Empty icon={Wallet} title={vazio} />
      ) : (
        <ul className="divide-y divide-sand-100">
          {filtrados.map((l) => {
            const atrasado = !l.pago_em && l.vencimento && l.vencimento < hojeSP()
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
                <span className={cx('grid size-9 shrink-0 place-items-center rounded-full', l.tipo === 'entrada' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600')}>
                  {l.tipo === 'entrada' ? <ArrowDownCircle className="size-5" /> : <ArrowUpCircle className="size-5" />}
                </span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate font-medium">{l.descricao}</p>
                  <p className="truncate text-xs text-sand-500">
                    {l.categoria}
                    {l.obras && ` · ${l.obras.nome}`}
                    {l.fornecedores && ` · ${l.fornecedores.nome}`}
                    {l.clientes && ` · ${l.clientes.nome}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cx('font-semibold tabular', l.tipo === 'entrada' ? 'text-emerald-700' : 'text-sand-900')}>
                    {l.tipo === 'entrada' ? '+' : '−'} {brl(l.valor)}
                  </p>
                  <p className={cx('text-xs', atrasado ? 'font-medium text-red-600' : 'text-sand-500')}>
                    {l.pago_em ? `${l.tipo === 'entrada' ? 'recebido' : 'pago'} ${data(l.pago_em)}` : l.vencimento ? `${atrasado ? 'venceu' : 'vence'} ${data(l.vencimento)}` : 'sem data'}
                  </p>
                </div>
                <div className="flex w-full justify-end gap-1 sm:w-auto">
                  {!l.pago_em && (
                    <Button size="sm" variant="secondary" onClick={() => marcarPago(l)}>
                      <Check className="size-4" /> {l.tipo === 'entrada' ? 'Recebi' : 'Paguei'}
                    </Button>
                  )}
                  {l.comprovante_path && (
                    <Button size="sm" variant="ghost" onClick={() => verComprovante(l)} aria-label="Ver comprovante">
                      <Paperclip className="size-4" />
                    </Button>
                  )}
                  {l.origem !== 'vale' && l.origem !== 'pagamento' && (
                    <Button size="sm" variant="ghost" onClick={() => onEditar(l)} aria-label="Editar">
                      <Pencil className="size-4" />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => apagar(l)} aria-label="Apagar" className="hover:text-red-600">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function PorCategoria({ itens }) {
  const saidas = itens.filter((l) => l.tipo === 'saida')
  const total = saidas.reduce((s, l) => s + Number(l.valor), 0)
  const grupos = Object.entries(saidas.reduce((a, l) => ({ ...a, [l.categoria]: (a[l.categoria] || 0) + Number(l.valor) }), {})).sort((a, b) => b[1] - a[1])
  if (!grupos.length) return <Card><Empty icon={Wallet} title="Nenhuma saída neste mês" /></Card>
  return (
    <Card className="p-4 sm:p-5">
      <p className="mb-4 text-sm text-sand-500">
        Para onde foi o dinheiro no mês · total <b className="text-sand-900">{brl(total)}</b>
      </p>
      <ul className="flex flex-col gap-3">
        {grupos.map(([cat, v]) => (
          <li key={cat}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span className="truncate">{cat}</span>
              <span className="shrink-0 font-medium tabular">
                {brl(v)} <span className="text-sand-400">· {Math.round((v / total) * 100)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-sand-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(v / total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function PorObra() {
  const { data: obras, loading } = useData(async () => {
    const [o, l] = await Promise.all([
      supabase.from('obras').select('id, nome, status, valor_orcado').order('created_at', { ascending: false }),
      supabase.from('lancamentos').select('obra_id, tipo, valor, pago_em').not('obra_id', 'is', null),
    ])
    const lanc = check(l)
    return check(o).map((ob) => {
      const da = lanc.filter((x) => x.obra_id === ob.id)
      const custo = da.filter((x) => x.tipo === 'saida').reduce((s, x) => s + Number(x.valor), 0)
      const recebido = da.filter((x) => x.tipo === 'entrada' && x.pago_em).reduce((s, x) => s + Number(x.valor), 0)
      return { ...ob, custo, recebido }
    })
  })
  if (loading && !obras) return <Loading />
  if (!obras?.length) return <Card><Empty icon={HardHat} title="Nenhuma obra" /></Card>
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {obras.map((o) => {
        const orc = Number(o.valor_orcado) || 0
        const pct = orc ? Math.min(100, (o.custo / orc) * 100) : 0
        return (
          <Card key={o.id} className="p-4">
            <Link to={`/obras/${o.id}`} className="font-semibold hover:underline">
              {o.nome}
            </Link>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-xs text-sand-500">Orçado</dt>
                <dd className="font-medium tabular">{brl(orc)}</dd>
              </div>
              <div>
                <dt className="text-xs text-sand-500">Gasto</dt>
                <dd className="font-medium tabular text-red-700">{brl(o.custo)}</dd>
              </div>
              <div>
                <dt className="text-xs text-sand-500">Recebido</dt>
                <dd className="font-medium tabular text-emerald-700">{brl(o.recebido)}</dd>
              </div>
            </dl>
            {orc > 0 && (
              <>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-100">
                  <div className={cx('h-full rounded-full', pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-sand-500">{Math.round((o.custo / orc) * 100)}% do orçado já gasto · lucro previsto {brl(orc - o.custo)}</p>
              </>
            )}
          </Card>
        )
      })}
    </div>
  )
}

export function LancamentoModal({ inicial, onClose, onSaved }) {
  const toast = useToast()
  const editando = Boolean(inicial.id)
  const [f, setF] = useState(() => ({
    tipo: inicial.tipo ?? 'saida',
    descricao: inicial.descricao ?? '',
    valor: inicial.valor ?? '',
    categoria: inicial.categoria ?? (inicial.tipo === 'entrada' ? 'Recebimento de cliente' : 'Material'),
    pago: inicial.id ? Boolean(inicial.pago_em) : true,
    pago_em: inicial.pago_em ?? hojeSP(),
    vencimento: inicial.vencimento ?? hojeSP(),
    forma: inicial.forma ?? 'Pix',
    obra_id: inicial.obra_id ?? '',
    cliente_id: inicial.cliente_id ?? '',
    fornecedor_id: inicial.fornecedor_id ?? '',
    observacoes: inicial.observacoes ?? '',
  }))
  const [arquivo, setArquivo] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const { data: listas } = useData(async () => {
    const [o, c, fo] = await Promise.all([
      supabase.from('obras').select('id, nome, status, cliente_id').order('nome'),
      supabase.from('clientes').select('id, nome').order('nome'),
      supabase.from('fornecedores').select('id, nome').order('nome'),
    ])
    return { obras: check(o), clientes: check(c), fornecedores: check(fo) }
  })
  const cats = useMemo(() => CATEGORIAS[f.tipo], [f.tipo])

  const salvar = async (e) => {
    e.preventDefault()
    if (!(Number(f.valor) > 0)) return toast('Informe o valor', 'erro')
    setSalvando(true)
    try {
      let comprovante_path = inicial.comprovante_path ?? null
      if (arquivo) {
        if (arquivo.size > 15 * 1024 * 1024) throw new Error('Comprovante passa de 15 MB')
        const nome = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '_')
        comprovante_path = `${new Date().toISOString().slice(0, 7)}/${Date.now()}_${nome}`
        const up = await supabase.storage.from('financeiro').upload(comprovante_path, arquivo)
        if (up.error) throw new Error(up.error.message)
      }
      const payload = {
        tipo: f.tipo,
        descricao: f.descricao.trim(),
        valor: Number(f.valor),
        categoria: f.categoria,
        pago_em: f.pago ? f.pago_em : null,
        vencimento: f.pago ? f.pago_em : f.vencimento || null,
        forma: f.forma || null,
        obra_id: f.obra_id || null,
        cliente_id: f.tipo === 'entrada' ? f.cliente_id || null : null,
        fornecedor_id: f.tipo === 'saida' ? f.fornecedor_id || null : null,
        observacoes: f.observacoes.trim() || null,
        comprovante_path,
      }
      if (editando) check(await supabase.from('lancamentos').update(payload).eq('id', inicial.id))
      else check(await supabase.from('lancamentos').insert(payload))
      toast('Lançamento salvo')
      onSaved?.()
      onClose()
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  const ehEntrada = f.tipo === 'entrada'
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={editando ? 'Editar lançamento' : ehEntrada ? 'Nova entrada (dinheiro que entrou)' : 'Nova saída (gasto)'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="lanc-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="lanc-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <div className="inline-flex rounded-lg bg-sand-200/60 p-1 sm:col-span-2">
          {[
            ['saida', 'Saída / gasto'],
            ['entrada', 'Entrada / recebimento'],
          ].map(([v, t]) => (
            <button
              type="button"
              key={v}
              onClick={() => setF((s) => ({ ...s, tipo: v, categoria: CATEGORIAS[v][0] }))}
              className={cx('flex-1 rounded-md px-3 py-1.5 text-sm font-medium', f.tipo === v ? 'bg-white shadow-sm' : 'text-sand-600')}
            >
              {t}
            </button>
          ))}
        </div>
        <Input label="Descrição" required maxLength={150} placeholder={ehEntrada ? 'Ex.: 2ª parcela da reforma' : 'Ex.: 20 sacos de cimento'} value={f.descricao} onChange={set('descricao')} className="sm:col-span-2" />
        <Input label="Valor (R$)" type="number" inputMode="decimal" step="0.01" min="0.01" max="10000000" required value={f.valor} onChange={set('valor')} />
        <Select label="Categoria" value={f.categoria} onChange={set('categoria')}>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input type="checkbox" className="size-4 accent-brand-500" checked={f.pago} onChange={(e) => setF((s) => ({ ...s, pago: e.target.checked }))} />
          {ehEntrada ? 'Já recebi' : 'Já paguei'}
        </label>
        {f.pago ? (
          <Input label={ehEntrada ? 'Recebido em' : 'Pago em'} type="date" value={f.pago_em} onChange={set('pago_em')} />
        ) : (
          <Input label="Vencimento" type="date" value={f.vencimento} onChange={set('vencimento')} hint="Fica em “A pagar / receber”" />
        )}
        <Select label="Forma" value={f.forma} onChange={set('forma')}>
          {[...FORMAS, 'Boleto', 'Cartão', 'Cheque'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
        <Select label="Obra" value={f.obra_id} onChange={(e) => {
          const o = listas?.obras.find((x) => x.id === e.target.value)
          setF((s) => ({ ...s, obra_id: e.target.value, cliente_id: s.cliente_id || o?.cliente_id || '' }))
        }}>
          <option value="">— Sem obra (custo geral) —</option>
          {listas?.obras.filter((o) => o.status !== 'concluida' || o.id === f.obra_id).map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
        {ehEntrada ? (
          <Select label="Cliente" value={f.cliente_id} onChange={set('cliente_id')}>
            <option value="">—</option>
            {listas?.clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Select>
        ) : (
          <Select label="Fornecedor" value={f.fornecedor_id} onChange={set('fornecedor_id')}>
            <option value="">—</option>
            {listas?.fornecedores.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Select>
        )}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium text-sand-700">Comprovante / nota (opcional)</span>
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setArquivo(e.target.files[0] || null)} className="min-w-0 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-sand-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
          {inicial.comprovante_path && !arquivo && <span className="text-xs text-sand-500">Já tem um comprovante anexado. Escolha outro para trocar.</span>}
        </div>
        <Textarea label="Observações" rows={2} value={f.observacoes} onChange={set('observacoes')} className="sm:col-span-2" />
      </form>
    </Modal>
  )
}
