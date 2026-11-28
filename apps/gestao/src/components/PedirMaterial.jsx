import { useMemo, useState } from 'react'
import { MessageCircle, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { Modal, Button, Select, Textarea, cx } from './ui'
import { whatsapp } from '../pages/Fornecedores'

/** Monta a lista de materiais faltantes e abre o WhatsApp do fornecedor. */
export default function PedirMaterial({ obra, materiais, onClose }) {
  const { data: fornecedores } = useData(async () =>
    check(await supabase.from('fornecedores').select('id, nome, contato_nome, telefone, categorias, favorito').order('favorito', { ascending: false }).order('nome')),
  )
  const comWhats = (fornecedores || []).filter((f) => f.telefone)
  const [fornId, setFornId] = useState('')
  const [marcados, setMarcados] = useState(() => new Set(materiais.map((m) => m.id)))
  const [editado, setEditado] = useState(null)
  const forn = comWhats.find((f) => f.id === fornId)

  const mensagemPadrao = useMemo(() => {
    const itens = materiais.filter((m) => marcados.has(m.id)).map((m) => `• ${m.titulo}${m.quantidade ? ` — ${m.quantidade}` : ''}`)
    const saudacao = forn?.contato_nome ? `Olá, ${forn.contato_nome.split(/[\s(]/)[0]}!` : 'Olá!'
    return [
      `${saudacao} Aqui é da *Inova Empreiteira*.`,
      `Gostaria de um orçamento para a obra *${obra.nome}*${obra.endereco ? ` (${obra.endereco})` : ''}:`,
      '',
      ...itens,
      '',
      'Qual o valor e o prazo de entrega? Obrigada!',
    ].join('\n')
  }, [materiais, marcados, forn, obra])

  const mensagem = editado ?? mensagemPadrao
  const alternar = (id) => {
    setEditado(null)
    setMarcados((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title="Pedir material ao fornecedor"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <a
            href={forn ? whatsapp(forn.telefone, mensagem) : undefined}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => (!forn || marcados.size === 0) && e.preventDefault()}
            className={cx(
              'inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700',
              (!forn || marcados.size === 0) && 'pointer-events-none opacity-50',
            )}
          >
            <MessageCircle className="size-4" /> Abrir WhatsApp
          </a>
        </>
      }
    >
      {fornecedores && comWhats.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <Truck className="mb-2 size-8 text-brand-500" />
          <p className="font-medium">Nenhum fornecedor com WhatsApp cadastrado</p>
          <Link to="/fornecedores" className="mt-2 text-sm font-medium text-brand-600 hover:underline">
            Cadastrar fornecedor
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Select label="Fornecedor" value={fornId} onChange={(e) => { setFornId(e.target.value); setEditado(null) }}>
            <option value="">Escolha…</option>
            {comWhats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.favorito ? '★ ' : ''}
                {f.nome}
                {f.categorias.length ? ` — ${f.categorias.slice(0, 2).join(', ')}` : ''}
              </option>
            ))}
          </Select>

          <div>
            <p className="mb-2 text-sm font-medium text-sand-700">Materiais</p>
            <ul className="flex flex-col gap-1.5">
              {materiais.map((m) => (
                <li key={m.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={marcados.has(m.id)} onChange={() => alternar(m.id)} className="size-4 accent-brand-500" />
                    {m.titulo}
                    {m.quantidade && <span className="text-sand-500">— {m.quantidade}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <Textarea label="Mensagem (pode editar)" rows={8} value={mensagem} onChange={(e) => setEditado(e.target.value)} />
        </div>
      )}
    </Modal>
  )
}
