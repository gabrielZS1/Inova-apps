import { useState } from 'react'
import { Plus, Truck, Search, Phone, Mail, Pencil, Trash2, Star, MapPin, Globe, Clock3, QrCode } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { telefone as fmtTel, documento as fmtDoc, cep as fmtCep, validaCpf, validaCnpj } from '../lib/format'
import { PageHeader, Button, Card, Loading, ErrorBox, Empty, Modal, Input, Select, Textarea, Badge, cx } from '../components/ui'
import { useToast } from '../components/toast'

export const CATEGORIAS = [
  'Material básico', 'Ferragens', 'Elétrica', 'Hidráulica', 'Madeira', 'Tintas', 'Pisos e revestimentos',
  'Vidros', 'Gesso / Drywall', 'Concreto usinado', 'Locação de equipamentos', 'Caçamba / Entulho', 'Serviços', 'Outros',
]

const vazio = {
  nome: '', tipo: 'PJ', documento: '', categorias: [], contato_nome: '', telefone: '', telefone2: '', email: '', site: '',
  cep: '', endereco: '', cidade: '', uf: '', pix: '', prazo_entrega: '', observacoes: '', favorito: false,
}

export const whatsapp = (tel, texto = '') => `https://wa.me/55${(tel || '').replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`

export default function Fornecedores() {
  const toast = useToast()
  const [editando, setEditando] = useState(null)
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('')
  const { data: lista, loading, error, reload } = useData(async () =>
    check(await supabase.from('fornecedores').select('*').order('favorito', { ascending: false }).order('nome')),
  )

  const usadas = CATEGORIAS.filter((c) => lista?.some((f) => f.categorias.includes(c)))
  const filtrados = (lista || [])
    .filter((f) => !categoria || f.categorias.includes(categoria))
    .filter((f) => !busca || `${f.nome} ${f.contato_nome ?? ''} ${f.categorias.join(' ')} ${f.cidade ?? ''}`.toLowerCase().includes(busca.toLowerCase()))

  const favoritar = async (f) => {
    check(await supabase.from('fornecedores').update({ favorito: !f.favorito }).eq('id', f.id))
    reload()
  }
  const excluir = async (f) => {
    if (!confirm(`Excluir o fornecedor ${f.nome}?`)) return
    try {
      check(await supabase.from('fornecedores').delete().eq('id', f.id))
      reload()
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  return (
    <>
      <PageHeader
        title="Fornecedores"
        subtitle="Lojas, depósitos e prestadores. Peça material direto pelo WhatsApp."
        actions={
          <Button onClick={() => setEditando(vazio)}>
            <Plus className="size-4" /> Novo fornecedor
          </Button>
        }
      />

      <div className="relative mb-4 w-full sm:max-w-xs">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-sand-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar fornecedor"
          maxLength={60}
          className="h-10 w-full rounded-lg border border-sand-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>
      {usadas.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {['', ...usadas].map((c) => (
            <button
              key={c || 'todas'}
              onClick={() => setCategoria(c)}
              className={cx(
                'rounded-full border px-3 py-1 text-sm font-medium',
                categoria === c ? 'border-brand-500 bg-brand-500 text-white' : 'border-sand-300 bg-white text-sand-700 hover:bg-sand-50',
              )}
            >
              {c || 'Todas'}
            </button>
          ))}
        </div>
      )}

      <ErrorBox error={error} onRetry={reload} />
      {loading && !lista ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <Card>
          <Empty
            icon={Truck}
            title={lista?.length ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor cadastrado'}
            text="Cadastre os depósitos e lojas que vocês mais usam."
            action={
              !lista?.length && (
                <Button onClick={() => setEditando(vazio)}>
                  <Plus className="size-4" /> Cadastrar o primeiro
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((f) => (
            <Card key={f.id} className="flex flex-col p-5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{f.nome}</p>
                  {f.contato_nome && <p className="text-sm text-sand-500">Falar com {f.contato_nome}</p>}
                </div>
                <button onClick={() => favoritar(f)} className="rounded p-1.5 hover:bg-sand-100" aria-label={f.favorito ? 'Tirar dos favoritos' : 'Favoritar'}>
                  <Star className={cx('size-4', f.favorito ? 'fill-amber-400 text-amber-500' : 'text-sand-400')} />
                </button>
                <button onClick={() => setEditando(f)} className="rounded p-1.5 text-sand-400 hover:bg-sand-100 hover:text-sand-700" aria-label="Editar">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => excluir(f)} className="rounded p-1.5 text-sand-400 hover:bg-red-50 hover:text-red-600" aria-label="Excluir">
                  <Trash2 className="size-4" />
                </button>
              </div>
              {f.categorias.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {f.categorias.map((c) => (
                    <Badge key={c} tone="brand">
                      {c}
                    </Badge>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-col gap-1.5 text-sm text-sand-600">
                {f.telefone && (
                  <a href={whatsapp(f.telefone)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-brand-600">
                    <Phone className="size-3.5" /> {f.telefone}
                    {f.telefone2 && <span className="text-sand-400">· {f.telefone2}</span>}
                  </a>
                )}
                {f.email && (
                  <a href={`mailto:${f.email}`} className="flex items-center gap-2 truncate hover:text-brand-600">
                    <Mail className="size-3.5" /> {f.email}
                  </a>
                )}
                {f.site && (
                  <a href={f.site.startsWith('http') ? f.site : `https://${f.site}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 truncate hover:text-brand-600">
                    <Globe className="size-3.5" /> {f.site}
                  </a>
                )}
                {(f.endereco || f.cidade) && (
                  <span className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" /> {[f.endereco, f.cidade && `${f.cidade}${f.uf ? `/${f.uf}` : ''}`].filter(Boolean).join(' — ')}
                  </span>
                )}
                {f.prazo_entrega && (
                  <span className="flex items-center gap-2">
                    <Clock3 className="size-3.5" /> Entrega: {f.prazo_entrega}
                  </span>
                )}
                {f.pix && (
                  <span className="flex items-center gap-2">
                    <QrCode className="size-3.5" /> Pix: {f.pix}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {editando && <FornecedorModal fornecedor={editando} onClose={() => setEditando(null)} onSaved={reload} />}
    </>
  )
}

function FornecedorModal({ fornecedor, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => {
    const b = { ...vazio }
    for (const k of Object.keys(b)) b[k] = fornecedor[k] ?? b[k]
    return b
  })
  const [salvando, setSalvando] = useState(false)
  const set = (k, fmt) => (e) => setF((s) => ({ ...s, [k]: fmt ? fmt(e.target.value) : e.target.value }))
  const alternarCat = (c) => setF((s) => ({ ...s, categorias: s.categorias.includes(c) ? s.categorias.filter((x) => x !== c) : [...s.categorias, c] }))

  const nDoc = f.documento.replace(/\D/g, '').length
  const docCompleto = nDoc === (f.tipo === 'PJ' ? 14 : 11)
  const docInvalido = docCompleto && !(f.tipo === 'PJ' ? validaCnpj(f.documento) : validaCpf(f.documento))
  const rotuloDoc = f.tipo === 'PJ' ? 'CNPJ' : 'CPF'

  const buscarCep = async (v) => {
    const d = v.replace(/\D/g, '')
    if (d.length !== 8) return
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json()
      if (!r.erro) setF((s) => ({ ...s, endereco: s.endereco || [r.logradouro, r.bairro].filter(Boolean).join(', '), cidade: r.localidade, uf: r.uf }))
    } catch {
      /* sem internet */
    }
  }

  const salvar = async (e) => {
    e.preventDefault()
    if (nDoc && !docCompleto) return toast(`${rotuloDoc} incompleto`, 'erro')
    if (docInvalido) return toast(`${rotuloDoc} inválido. Confira os números.`, 'erro')
    for (const k of ['telefone', 'telefone2']) {
      const n = f[k].replace(/\D/g, '').length
      if (n && n < 10) return toast('Telefone incompleto (DDD + número)', 'erro')
    }
    setSalvando(true)
    try {
      if (fornecedor.id) check(await supabase.from('fornecedores').update(f).eq('id', fornecedor.id))
      else check(await supabase.from('fornecedores').insert(f))
      toast('Fornecedor salvo')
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
      title={fornecedor.id ? 'Editar fornecedor' : 'Novo fornecedor'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="fornecedor-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="fornecedor-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Input label="Nome / Razão social" required maxLength={120} value={f.nome} onChange={set('nome')} className="sm:col-span-2" />
        <Select label="Tipo" value={f.tipo} onChange={(e) => setF((s) => ({ ...s, tipo: e.target.value, documento: fmtDoc(s.documento, e.target.value) }))}>
          <option value="PJ">Empresa</option>
          <option value="PF">Pessoa física</option>
        </Select>
        <Input
          label={rotuloDoc}
          inputMode="numeric"
          maxLength={f.tipo === 'PJ' ? 18 : 14}
          placeholder={f.tipo === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
          value={f.documento}
          onChange={(e) => setF((s) => ({ ...s, documento: fmtDoc(e.target.value, s.tipo) }))}
          error={docInvalido ? `${rotuloDoc} inválido` : undefined}
        />

        <div className="sm:col-span-2">
          <p className="mb-2 text-sm font-medium text-sand-700">O que fornece</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => alternarCat(c)}
                className={cx(
                  'rounded-full border px-3 py-1 text-sm',
                  f.categorias.includes(c) ? 'border-brand-500 bg-brand-50 font-medium text-brand-700' : 'border-sand-300 text-sand-600 hover:bg-sand-50',
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <Input label="Pessoa de contato" maxLength={80} placeholder="Ex.: Carlos (vendas)" value={f.contato_nome} onChange={set('contato_nome')} />
        <Input label="E-mail" type="email" maxLength={120} placeholder="vendas@loja.com" value={f.email} onChange={set('email')} />
        <Input label="Telefone / WhatsApp" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 00000-0000" value={f.telefone} onChange={set('telefone', fmtTel)} />
        <Input label="Telefone 2" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 0000-0000" value={f.telefone2} onChange={set('telefone2', fmtTel)} />
        <Input label="CEP" inputMode="numeric" maxLength={9} placeholder="00000-000" value={f.cep} onChange={(e) => { const v = fmtCep(e.target.value); setF((s) => ({ ...s, cep: v })); buscarCep(v) }} />
        <Input label="Endereço" maxLength={160} value={f.endereco} onChange={set('endereco')} />
        <div className="grid grid-cols-[1fr_5rem] gap-3">
          <Input label="Cidade" maxLength={80} value={f.cidade} onChange={set('cidade')} />
          <Input label="UF" maxLength={2} placeholder="SP" value={f.uf} onChange={(e) => setF((s) => ({ ...s, uf: e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase() }))} />
        </div>
        <Input label="Site / Instagram" maxLength={120} value={f.site} onChange={set('site')} />
        <Input label="Chave Pix" maxLength={80} value={f.pix} onChange={set('pix')} />
        <Input label="Prazo de entrega" maxLength={60} placeholder="Ex.: mesmo dia, 48h" value={f.prazo_entrega} onChange={set('prazo_entrega')} />
        <Textarea label="Observações" value={f.observacoes} onChange={set('observacoes')} className="sm:col-span-2" placeholder="Condições de pagamento, desconto, horário…" />
      </form>
    </Modal>
  )
}
