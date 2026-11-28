import { useState } from 'react'
import { Link } from 'react-router'
import { Plus, PackageX, Truck, PackageCheck, Smartphone, HardHat, MessageCircle, Undo2, Trash2, ShoppingCart } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, dataHora, hojeSP } from '../lib/format'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Badge, Tabs, cx } from '../components/ui'
import { useToast } from '../components/toast'
import PedirMaterial from '../components/PedirMaterial'

const COLUNAS = {
  pendente: { label: 'Faltando', icon: PackageX, cor: 'text-amber-600 bg-amber-50' },
  pedido: { label: 'Pedido / a caminho', icon: Truck, cor: 'text-sky-600 bg-sky-50' },
  entregue: { label: 'Chegou', icon: PackageCheck, cor: 'text-emerald-600 bg-emerald-50' },
}

export default function Estoque() {
  const toast = useToast()
  const [obraFiltro, setObraFiltro] = useState('')
  const [aba, setAba] = useState('pendente')
  const [pedindo, setPedindo] = useState(null)
  const [whats, setWhats] = useState(null)
  const [novo, setNovo] = useState(false)

  const { data: itens, loading, error, reload } = useData(async () => {
    const desde = new Date(Date.now() - 30 * 864e5).toISOString()
    return check(
      await supabase
        .from('obra_lembretes')
        .select('*, obras(id, nome, endereco, status), colaboradores(nome), fornecedores(id, nome)')
        .eq('tipo', 'material')
        .or(`status_material.neq.entregue,concluido_em.gte.${desde}`)
        .order('created_at', { ascending: false }),
    )
  })

  const filtrados = (itens || []).filter((i) => !obraFiltro || i.obra_id === obraFiltro)
  const porStatus = (s) => filtrados.filter((i) => i.status_material === s).sort((a, b) => (a.prioridade === 'alta' ? -1 : 0) - (b.prioridade === 'alta' ? -1 : 0))
  const obras = [...new Map((itens || []).map((i) => [i.obra_id, i.obras])).values()].filter(Boolean)

  const mover = async (item, status) => {
    const extra =
      status === 'entregue'
        ? { concluido: true, concluido_em: new Date().toISOString() }
        : status === 'pendente'
          ? { concluido: false, concluido_em: null, pedido_em: null }
          : { concluido: false, concluido_em: null }
    try {
      check(await supabase.from('obra_lembretes').update({ status_material: status, ...extra }).eq('id', item.id))
      if (status === 'entregue') toast(`${item.titulo} chegou na obra`)
      reload()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }
  const apagar = async (item) => {
    if (!confirm(`Apagar "${item.titulo}"?`)) return
    check(await supabase.from('obra_lembretes').delete().eq('id', item.id))
    reload()
  }

  const coluna = (status) => {
    const c = COLUNAS[status]
    const lista = porStatus(status)
    // agrupa os faltantes por obra para pedir tudo de uma vez
    const pendentesPorObra = status === 'pendente' ? Object.values(lista.reduce((a, i) => ({ ...a, [i.obra_id]: [...(a[i.obra_id] || []), i] }), {})) : []
    return (
      <div className="min-w-0">
        <div className="mb-3 hidden items-center gap-2 lg:flex">
          <span className={cx('grid size-8 place-items-center rounded-lg', c.cor)}>
            <c.icon className="size-4" />
          </span>
          <h2 className="font-semibold">{c.label}</h2>
          <span className="rounded-full bg-sand-200 px-2 text-xs font-medium">{lista.length}</span>
        </div>
        {status === 'pendente' && pendentesPorObra.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {pendentesPorObra.map((g) => (
              <Button key={g[0].obra_id} size="sm" variant="secondary" onClick={() => setWhats(g)} className="h-auto min-h-8 max-w-full justify-start whitespace-normal py-1.5 text-left">
                <MessageCircle className="size-4 shrink-0 text-emerald-600" />
                <span className="min-w-0 truncate">
                  Pedir {g.length === 1 ? 'o material' : `os ${g.length} materiais`} de {g[0].obras?.nome}
                </span>
              </Button>
            ))}
          </div>
        )}
        {lista.length === 0 ? (
          <Card>
            <Empty icon={c.icon} title={status === 'pendente' ? 'Nada faltando' : status === 'pedido' ? 'Nenhum pedido a caminho' : 'Nada chegou nos últimos 30 dias'} />
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {lista.map((i) => (
              <Card key={i.id} className={cx('p-4', i.prioridade === 'alta' && status === 'pendente' && 'border-red-200')}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{i.titulo}</p>
                    {i.quantidade && <p className="text-sm text-sand-600">{i.quantidade}</p>}
                  </div>
                  {i.prioridade === 'alta' && status === 'pendente' && <Badge tone="red">Urgente</Badge>}
                </div>
                <Link to={`/obras/${i.obra_id}`} className="mt-2 flex items-center gap-1.5 text-sm text-sand-600 hover:text-brand-600">
                  <HardHat className="size-3.5 shrink-0" /> <span className="truncate">{i.obras?.nome}</span>
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-sand-500">
                  {i.origem === 'colaborador' ? (
                    <>
                      <Smartphone className="size-3" /> {i.colaboradores?.nome?.split(' ')[0] ?? 'Equipe'} avisou
                    </>
                  ) : (
                    'Escritório'
                  )}
                  <span>· {dataHora(i.created_at)}</span>
                </p>
                {i.descricao && <p className="mt-1 text-sm text-sand-600">{i.descricao}</p>}
                {status !== 'pendente' && (i.fornecedores || i.valor) && (
                  <p className="mt-2 rounded-lg bg-sand-50 px-2 py-1.5 text-sm">
                    {i.fornecedores?.nome ?? 'Fornecedor não informado'}
                    {i.valor ? ` · ${brl(i.valor)}` : ''}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {status === 'pendente' && (
                    <Button size="sm" onClick={() => setPedindo(i)}>
                      <ShoppingCart className="size-4" /> Fiz o pedido
                    </Button>
                  )}
                  {status === 'pedido' && (
                    <Button size="sm" onClick={() => mover(i, 'entregue')}>
                      <PackageCheck className="size-4" /> Chegou
                    </Button>
                  )}
                  {status !== 'pendente' && (
                    <Button size="sm" variant="ghost" onClick={() => mover(i, status === 'entregue' ? 'pedido' : 'pendente')}>
                      <Undo2 className="size-4" /> Voltar
                    </Button>
                  )}
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" onClick={() => apagar(i)} aria-label="Apagar" className="hover:text-red-600">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Estoque"
        subtitle="Todos os avisos de falta de material, de todas as obras."
        actions={
          <Button onClick={() => setNovo(true)}>
            <Plus className="size-4" /> Avisar falta
          </Button>
        }
      />
      {obras.length > 1 && (
        <Select aria-label="Filtrar por obra" value={obraFiltro} onChange={(e) => setObraFiltro(e.target.value)} className="mb-4 w-full sm:max-w-xs">
          <option value="">Todas as obras</option>
          {obras.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
      )}
      <ErrorBox error={error} onRetry={reload} />

      {loading && !itens ? (
        <Loading />
      ) : (
        <>
          {/* celular: abas */}
          <div className="lg:hidden">
            <Tabs value={aba} onChange={setAba} tabs={Object.entries(COLUNAS).map(([v, c]) => ({ value: v, label: c.label.split(' /')[0], count: porStatus(v).length }))} />
            {coluna(aba)}
          </div>
          {/* computador: 3 colunas */}
          <div className="hidden gap-5 lg:grid lg:grid-cols-3">
            {Object.keys(COLUNAS).map((s) => (
              <div key={s}>{coluna(s)}</div>
            ))}
          </div>
        </>
      )}

      {pedindo && <PedidoModal item={pedindo} onClose={() => setPedindo(null)} onSaved={reload} />}
      {whats && <PedirMaterial obra={whats[0].obras} materiais={whats} onClose={() => setWhats(null)} />}
      {novo && <NovaFaltaModal onClose={() => setNovo(false)} onSaved={reload} />}
    </>
  )
}

function PedidoModal({ item, onClose, onSaved }) {
  const toast = useToast()
  const [fornecedor, setFornecedor] = useState('')
  const [valor, setValor] = useState('')
  const [lancar, setLancar] = useState(true)
  const [pago, setPago] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const { data: fornecedores } = useData(async () => check(await supabase.from('fornecedores').select('id, nome, favorito').order('favorito', { ascending: false }).order('nome')))

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    try {
      check(
        await supabase
          .from('obra_lembretes')
          .update({ status_material: 'pedido', pedido_em: new Date().toISOString(), fornecedor_id: fornecedor || null, valor: valor ? Number(valor) : null })
          .eq('id', item.id),
      )
      if (lancar && Number(valor) > 0) {
        check(
          await supabase.from('lancamentos').insert({
            tipo: 'saida',
            categoria: 'Material',
            descricao: `${item.titulo}${item.quantidade ? ` (${item.quantidade})` : ''}`,
            valor: Number(valor),
            vencimento: hojeSP(),
            pago_em: pago ? hojeSP() : null,
            obra_id: item.obra_id,
            fornecedor_id: fornecedor || null,
            origem: 'material',
            origem_id: item.id,
          }),
        )
      }
      toast('Pedido registrado')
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
      title="Pedido feito"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="pedido-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="pedido-form" onSubmit={salvar} className="flex flex-col gap-4">
        <p className="font-medium">
          {item.titulo}
          {item.quantidade && <span className="font-normal text-sand-500"> · {item.quantidade}</span>}
          <span className="block text-sm font-normal text-sand-500">{item.obras?.nome}</span>
        </p>
        <Select label="Comprado de" value={fornecedor} onChange={(e) => setFornecedor(e.target.value)}>
          <option value="">— Não informar —</option>
          {fornecedores?.map((f) => (
            <option key={f.id} value={f.id}>
              {f.favorito ? '★ ' : ''}
              {f.nome}
            </option>
          ))}
        </Select>
        <Input label="Valor (R$, opcional)" type="number" inputMode="decimal" step="0.01" min="0" value={valor} onChange={(e) => setValor(e.target.value)} />
        {Number(valor) > 0 && (
          <div className="flex flex-col gap-2 rounded-lg bg-sand-50 p-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-brand-500" checked={lancar} onChange={(e) => setLancar(e.target.checked)} />
              Lançar como gasto da obra no Financeiro
            </label>
            {lancar && (
              <label className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-brand-500" checked={pago} onChange={(e) => setPago(e.target.checked)} />
                Já foi pago (senão fica em “A pagar”)
              </label>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}

function NovaFaltaModal({ onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ obra_id: '', titulo: '', quantidade: '', urgente: false })
  const [salvando, setSalvando] = useState(false)
  const { data: obras } = useData(async () => check(await supabase.from('obras').select('id, nome').neq('status', 'concluida').order('nome')))

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    try {
      check(
        await supabase.from('obra_lembretes').insert({
          obra_id: f.obra_id,
          tipo: 'material',
          titulo: f.titulo.trim(),
          quantidade: f.quantidade.trim() || null,
          prioridade: f.urgente ? 'alta' : 'normal',
        }),
      )
      toast('Falta registrada')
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
      title="Avisar falta de material"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="falta-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="falta-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Select label="Obra" required value={f.obra_id} onChange={(e) => setF((s) => ({ ...s, obra_id: e.target.value }))} className="sm:col-span-2">
          <option value="">Escolha…</option>
          {obras?.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
        <Input label="Material" required maxLength={150} placeholder="Ex.: Cimento CP-II" value={f.titulo} onChange={(e) => setF((s) => ({ ...s, titulo: e.target.value }))} />
        <Input label="Quantidade" maxLength={50} placeholder="Ex.: 10 sacos" value={f.quantidade} onChange={(e) => setF((s) => ({ ...s, quantidade: e.target.value }))} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4 accent-brand-500" checked={f.urgente} onChange={(e) => setF((s) => ({ ...s, urgente: e.target.checked }))} />
          Urgente
        </label>
      </form>
    </Modal>
  )
}
