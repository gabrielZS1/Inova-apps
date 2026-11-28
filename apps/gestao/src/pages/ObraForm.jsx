import { useState } from 'react'
import { LocateFixed, Search, MapPin } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { Modal, Button, Input, Select, Textarea } from '../components/ui'
import { useToast } from '../components/toast'

export const STATUS_OBRA = {
  orcamento: { label: 'Orçamento', tone: 'blue' },
  em_andamento: { label: 'Em andamento', tone: 'green' },
  pausada: { label: 'Pausada', tone: 'amber' },
  concluida: { label: 'Concluída', tone: 'neutral' },
}

const vazio = {
  nome: '', cliente_id: '', endereco: '', status: 'em_andamento', data_inicio: '', previsao_fim: '',
  valor_orcado: '', descricao: '', lat: '', lng: '', raio_m: 200,
}

export default function ObraForm({ open, onClose, obra, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => ({ ...vazio, ...limpar(obra) }))
  const [salvando, setSalvando] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const { data: clientes } = useData(async () => check(await supabase.from('clientes').select('id, nome').order('nome')), [])

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  // coordenadas: só números, sinal de menos e ponto (vírgula vira ponto)
  const setCoord = (k) => (e) => {
    const v = e.target.value.replace(',', '.').replace(/[^\d.-]/g, '').replace(/(?!^)-/g, '').replace(/(\..*)\./g, '$1')
    setF((s) => ({ ...s, [k]: v }))
  }

  const minhaLocalizacao = () => {
    if (!navigator.geolocation) return toast('Este aparelho não tem GPS disponível', 'erro')
    setBuscando(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setF((s) => ({ ...s, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }))
        setBuscando(false)
        toast('Localização capturada')
      },
      () => {
        setBuscando(false)
        toast('Não foi possível pegar a localização. Verifique a permissão do GPS.', 'erro')
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  const buscarEndereco = async () => {
    if (!f.endereco.trim()) return toast('Preencha o endereço primeiro', 'erro')
    setBuscando(true)
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(f.endereco)}`,
      )
      const [res] = await r.json()
      if (!res) toast('Endereço não encontrado no mapa. Tente usar a localização no local da obra.', 'erro')
      else {
        setF((s) => ({ ...s, lat: Number(res.lat).toFixed(6), lng: Number(res.lon).toFixed(6) }))
        toast('Localização encontrada')
      }
    } catch {
      toast('Falha ao buscar o endereço', 'erro')
    }
    setBuscando(false)
  }

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    const payload = {
      ...f,
      cliente_id: f.cliente_id || null,
      data_inicio: f.data_inicio || null,
      previsao_fim: f.previsao_fim || null,
      valor_orcado: f.valor_orcado === '' ? null : Number(f.valor_orcado),
      lat: f.lat === '' ? null : Number(f.lat),
      lng: f.lng === '' ? null : Number(f.lng),
      raio_m: Number(f.raio_m) || 200,
    }
    try {
      const salvo = obra?.id
        ? check(await supabase.from('obras').update(payload).eq('id', obra.id).select().single())
        : check(await supabase.from('obras').insert(payload).select().single())
      toast(obra?.id ? 'Obra atualizada' : 'Obra cadastrada')
      onSaved?.(salvo)
      onClose()
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={obra?.id ? 'Editar obra' : 'Nova obra'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="obra-form" loading={salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="obra-form" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Input label="Nome da obra" required value={f.nome} onChange={set('nome')} placeholder="Ex.: Reforma casa Rua das Flores" className="sm:col-span-2" />
        <Select label="Cliente" value={f.cliente_id} onChange={set('cliente_id')}>
          <option value="">— Sem cliente —</option>
          {clientes?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
        <Select label="Situação" value={f.status} onChange={set('status')}>
          {Object.entries(STATUS_OBRA).map(([v, s]) => (
            <option key={v} value={v}>
              {s.label}
            </option>
          ))}
        </Select>
        <Input label="Início" type="date" value={f.data_inicio} onChange={set('data_inicio')} />
        <Input label="Previsão de término" type="date" value={f.previsao_fim} onChange={set('previsao_fim')} />
        <Input label="Valor orçado (R$)" type="number" step="0.01" min="0" value={f.valor_orcado} onChange={set('valor_orcado')} />
        <div />
        <Textarea label="Descrição do serviço" value={f.descricao} onChange={set('descricao')} className="sm:col-span-2" />

        <fieldset className="rounded-xl border border-sand-200 bg-sand-50 p-4 sm:col-span-2">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold">
            <MapPin className="size-4 text-brand-500" /> Local da obra
          </legend>
          <p className="mb-3 text-xs text-sand-500">
            Usado pelo app de ponto para conferir se o funcionário está mesmo na obra.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Endereço" maxLength={200} value={f.endereco} onChange={set('endereco')} placeholder="Rua, número, bairro, cidade" className="sm:col-span-2" />
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" size="sm" onClick={buscarEndereco} disabled={buscando}>
                <Search className="size-4" /> Achar pelo endereço
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={minhaLocalizacao} disabled={buscando}>
                <LocateFixed className="size-4" /> Estou na obra agora
              </Button>
              {f.lat && f.lng && (
                <a
                  href={`https://www.google.com/maps?q=${f.lat},${f.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center px-2 text-sm font-medium text-brand-600 hover:underline"
                >
                  Conferir no mapa
                </a>
              )}
            </div>
            <Input label="Latitude" maxLength={12} placeholder="-23.550500" value={f.lat} onChange={setCoord('lat')} inputMode="decimal" />
            <Input label="Longitude" maxLength={12} placeholder="-46.633900" value={f.lng} onChange={setCoord('lng')} inputMode="decimal" />
            <Input label="Raio permitido (metros)" type="number" min="30" max="5000" value={f.raio_m} onChange={set('raio_m')} hint="Padrão: 200 m" />
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

function limpar(obra) {
  if (!obra) return {}
  const o = {}
  for (const k of Object.keys(vazio)) o[k] = obra[k] ?? ''
  return o
}
