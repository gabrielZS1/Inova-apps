import { useState } from 'react'
import { Plus, Contact, Search, Phone, Mail, Pencil, Trash2, HardHat } from 'lucide-react'
import { Link } from 'react-router'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { telefone as fmtTel, documento as fmtDoc, validaCpf, validaCnpj } from '../lib/format'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Avatar } from '../components/ui'
import { useToast } from '../components/toast'

const vazio = { nome: '', tipo: 'PF', documento: '', telefone: '', email: '', endereco: '', observacoes: '' }

export default function Clientes() {
  const toast = useToast()
  const [editando, setEditando] = useState(null)
  const [busca, setBusca] = useState('')
  const { data: lista, loading, error, reload } = useData(async () =>
    check(await supabase.from('clientes').select('*, obras(id, nome, status)').order('nome')),
  )
  const filtrados = (lista || []).filter((c) => !busca || `${c.nome} ${c.documento ?? ''} ${c.telefone ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  const excluir = async (c) => {
    if (!confirm(`Excluir o cliente ${c.nome}? As obras dele continuam, só ficam sem cliente.`)) return
    try {
      check(await supabase.from('clientes').delete().eq('id', c.id))
      reload()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Orçamentos, recibos e notas fiscais entram aqui nas próximas fases."
        actions={
          <Button onClick={() => setEditando(vazio)}>
            <Plus className="size-4" /> Novo cliente
          </Button>
        }
      />
      <div className="relative mb-5 w-full sm:max-w-xs">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar cliente"
          className="h-10 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !lista ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <Card>
          <Empty icon={Contact} title={lista?.length ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((c) => (
            <Card key={c.id} className="flex flex-col p-5">
              <div className="flex items-start gap-3">
                <Avatar nome={c.nome} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.nome}</p>
                  <p className="text-xs text-sand-500">
                    {c.tipo === 'PJ' ? 'Empresa' : 'Pessoa física'}
                    {c.documento && ` · ${c.documento}`}
                  </p>
                </div>
                <button onClick={() => setEditando(c)} className="rounded p-1.5 text-sand-400 hover:bg-sand-100 hover:text-sand-700" aria-label="Editar">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => excluir(c)} className="rounded p-1.5 text-sand-400 hover:bg-red-50 hover:text-red-600" aria-label="Excluir">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-1 text-sm text-sand-600">
                {c.telefone && (
                  <a href={`https://wa.me/55${c.telefone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-brand-600">
                    <Phone className="size-3.5" /> {c.telefone}
                  </a>
                )}
                {c.email && (
                  <a href={`mailto:${c.email}`} className="flex items-center gap-2 truncate hover:text-brand-600">
                    <Mail className="size-3.5" /> {c.email}
                  </a>
                )}
              </div>
              {c.obras.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-sand-100 pt-3">
                  {c.obras.map((o) => (
                    <Link key={o.id} to={`/obras/${o.id}`} className="inline-flex items-center gap-1 rounded-md bg-sand-100 px-2 py-0.5 text-xs hover:bg-brand-50 hover:text-brand-700">
                      <HardHat className="size-3" /> {o.nome}
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {editando && <ClienteModal cliente={editando} onClose={() => setEditando(null)} onSaved={reload} />}
    </>
  )
}

function ClienteModal({ cliente, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => {
    const b = { ...vazio }
    for (const k of Object.keys(b)) b[k] = cliente[k] ?? ''
    return b
  })
  const [salvando, setSalvando] = useState(false)
  const set = (k, fmt) => (e) => setF((s) => ({ ...s, [k]: fmt ? fmt(e.target.value) : e.target.value }))

  const digitosDoc = f.documento.replace(/\D/g, '').length
  const docCompleto = digitosDoc === (f.tipo === 'PJ' ? 14 : 11)
  const docInvalido = docCompleto && !(f.tipo === 'PJ' ? validaCnpj(f.documento) : validaCpf(f.documento))

  const salvar = async (e) => {
    e.preventDefault()
    if (digitosDoc && !docCompleto) return toast(`${f.tipo === 'PJ' ? 'CNPJ' : 'CPF'} incompleto`, 'erro')
    if (docInvalido) return toast(`${f.tipo === 'PJ' ? 'CNPJ' : 'CPF'} inválido. Confira os números.`, 'erro')
    const tel = f.telefone.replace(/\D/g, '').length
    if (tel && tel < 10) return toast('Telefone incompleto (DDD + número)', 'erro')
    setSalvando(true)
    try {
      if (cliente.id) check(await supabase.from('clientes').update(f).eq('id', cliente.id))
      else check(await supabase.from('clientes').insert(f))
      toast('Cliente salvo')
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
      title={cliente.id ? 'Editar cliente' : 'Novo cliente'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="cliente-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="cliente-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Input label="Nome / Razão social" required value={f.nome} onChange={set('nome')} className="sm:col-span-2" />
        <Select label="Tipo" value={f.tipo} onChange={(e) => setF((s) => ({ ...s, tipo: e.target.value, documento: fmtDoc(s.documento, e.target.value) }))}>
          <option value="PF">Pessoa física</option>
          <option value="PJ">Empresa</option>
        </Select>
        <Input
          label={f.tipo === 'PJ' ? 'CNPJ' : 'CPF'}
          inputMode="numeric"
          maxLength={f.tipo === 'PJ' ? 18 : 14}
          placeholder={f.tipo === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
          value={f.documento}
          onChange={(e) => setF((s) => ({ ...s, documento: fmtDoc(e.target.value, s.tipo) }))}
          error={docInvalido ? `${f.tipo === 'PJ' ? 'CNPJ' : 'CPF'} inválido` : undefined}
        />
        <Input label="Telefone / WhatsApp" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 00000-0000" value={f.telefone} onChange={set('telefone', fmtTel)} />
        <Input label="E-mail" type="email" maxLength={120} placeholder="nome@email.com" value={f.email} onChange={set('email')} />
        <Input label="Endereço" maxLength={200} value={f.endereco} onChange={set('endereco')} className="sm:col-span-2" />
        <Textarea label="Observações" value={f.observacoes} onChange={set('observacoes')} className="sm:col-span-2" />
      </form>
    </Modal>
  )
}
