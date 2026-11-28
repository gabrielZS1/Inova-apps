import { useRef, useState } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, FileText, Upload, Download, Trash2, KeyRound, Smartphone, ShieldCheck, ShieldAlert, HardHat, Copy } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl, dataHora, tamanhoArquivo, duracao } from '../lib/format'
import { agruparPorDia } from '../lib/ponto'
import { PageHeader, Button, Card, Badge, Loading, ErrorBox, Empty, Tabs, Avatar, Input } from '../components/ui'
import { useToast } from '../components/toast'
import PontoTabela from '../components/PontoTabela'
import ColaboradorForm from './ColaboradorForm'
import { STATUS_OBRA } from './ObraForm'

const URL_PONTO = import.meta.env.VITE_URL_PONTO || 'inova-ponto.vercel.app'

export default function ColaboradorDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const [aba, setAba] = useState(() => params.get('aba') || 'dados')
  const { data: c, loading, error, reload } = useData(
    async () => check(await supabase.from('colaboradores').select('*, colaborador_documentos(*), obra_equipe(obras(id, nome, status))').eq('id', id).single()),
    [id],
  )

  if (loading && !c) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const excluir = async () => {
    if (!confirm(`Excluir ${c.nome} de vez? Isso apaga também os documentos e as marcações de ponto. Se a pessoa só saiu da empresa, prefira desmarcar "ativo".`)) return
    try {
      const paths = c.colaborador_documentos.map((d) => d.storage_path)
      if (paths.length) await supabase.storage.from('documentos').remove(paths)
      // apaga também as selfies do ponto
      const { data: selfies } = await supabase.storage.from('selfies').list(c.id, { limit: 1000 })
      if (selfies?.length) await supabase.storage.from('selfies').remove(selfies.map((s) => `${c.id}/${s.name}`))
      check(await supabase.from('colaboradores').delete().eq('id', id))
      toast('Colaborador excluído')
      nav('/colaboradores')
    } catch (e) {
      toast(e.message, 'erro')
    }
  }

  return (
    <>
      <PageHeader
        back={
          <Link to="/colaboradores" className="mb-2 inline-flex items-center gap-1 text-sm text-sand-500 hover:text-sand-800">
            <ArrowLeft className="size-4" /> Equipe
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            <Avatar nome={c.nome} className="size-11 text-base" />
            {c.nome}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {c.funcao || 'Sem função'} · {brl(c.salario)}
            {c.salario ? ` / ${{ mensal: 'mês', diaria: 'dia', hora: 'hora' }[c.tipo_salario]}` : ''}
            {!c.ativo && <Badge>Desligado</Badge>}
          </span>
        }
        actions={
          <Button variant="danger" onClick={excluir} aria-label="Excluir colaborador">
            <Trash2 className="size-4" />
          </Button>
        }
      />

      <Tabs
        value={aba}
        onChange={setAba}
        tabs={[
          { value: 'dados', label: 'Dados' },
          { value: 'documentos', label: 'Documentos', count: c.colaborador_documentos.length },
          { value: 'acesso', label: 'App de ponto' },
          { value: 'ponto', label: 'Horas' },
        ]}
      />

      {aba === 'dados' && (
        <Card className="p-5 sm:p-6">
          <ColaboradorForm key={c.id + c.nome} colaborador={c} onSaved={reload} />
        </Card>
      )}
      {aba === 'documentos' && <Documentos colab={c} reload={reload} />}
      {aba === 'acesso' && <Acesso colab={c} />}
      {aba === 'ponto' && <Horas colabId={c.id} />}
    </>
  )
}

function Documentos({ colab, reload }) {
  const toast = useToast()
  const input = useRef()
  const [enviando, setEnviando] = useState(false)
  const docs = [...colab.colaborador_documentos].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  const enviar = async (files) => {
    if (!files?.length) return
    setEnviando(true)
    for (const file of files) {
      if (file.size > 20 * 1024 * 1024) {
        toast(`${file.name} passa de 20 MB`, 'erro')
        continue
      }
      const limpo = file.name.normalize('NFD').replace(/[^\w.-]+/g, '_')
      const path = `colaboradores/${colab.id}/${Date.now()}_${limpo}`
      const up = await supabase.storage.from('documentos').upload(path, file)
      if (up.error) {
        toast(`Falha ao enviar ${file.name}: ${up.error.message}`, 'erro')
        continue
      }
      await supabase.from('colaborador_documentos').insert({ colaborador_id: colab.id, nome: file.name, storage_path: path, tamanho: file.size })
    }
    setEnviando(false)
    input.current.value = ''
    toast('Documentos enviados')
    reload()
  }

  const abrir = async (d) => {
    const { data: s, error } = await supabase.storage.from('documentos').createSignedUrl(d.storage_path, 300)
    if (error) return toast(error.message, 'erro')
    window.open(s.signedUrl, '_blank')
  }

  const remover = async (d) => {
    if (!confirm(`Apagar o documento "${d.nome}"?`)) return
    await supabase.storage.from('documentos').remove([d.storage_path])
    check(await supabase.from('colaborador_documentos').delete().eq('id', d.id))
    reload()
  }

  return (
    <Card>
      <div
        className="m-4 flex flex-col items-center rounded-xl border-2 border-dashed border-sand-300 px-4 py-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          enviar([...e.dataTransfer.files])
        }}
      >
        <Upload className="mb-2 size-6 text-brand-500" />
        <p className="font-medium">Arraste arquivos aqui ou</p>
        <Button variant="secondary" size="sm" className="mt-2" loading={enviando} onClick={() => input.current.click()}>
          Escolher arquivos / tirar foto
        </Button>
        <p className="mt-2 text-xs text-sand-500">RG, CPF, CTPS, comprovante de residência, ASO, certificados… (PDF ou foto, até 20 MB)</p>
        <input ref={input} type="file" multiple accept="image/*,application/pdf,.doc,.docx" className="hidden" onChange={(e) => enviar([...e.target.files])} />
      </div>
      {docs.length === 0 ? (
        <Empty icon={FileText} title="Nenhum documento ainda" />
      ) : (
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-4 py-3">
              <FileText className="size-5 shrink-0 text-sand-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.nome}</p>
                <p className="text-xs text-sand-500">
                  {tamanhoArquivo(d.tamanho)} · {dataHora(d.created_at)}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => abrir(d)} aria-label="Abrir">
                <Download className="size-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => remover(d)} aria-label="Apagar" className="hover:text-red-600">
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Acesso({ colab }) {
  const toast = useToast()
  const [pin, setPin] = useState('')
  const [salvando, setSalvando] = useState(false)
  const { data: acesso, reload } = useData(async () => check(await supabase.rpc('colaborador_acesso', { p_colaborador_id: colab.id })), [colab.id])
  const temPin = acesso?.tem_pin
  const obras = colab.obra_equipe.map((e) => e.obras).filter((o) => o && o.status !== 'concluida')

  const gerar = () => setPin(String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000))

  const liberar = async () => {
    if (!confirm(`Liberar ${colab.nome.split(' ')[0]} para entrar em um celular novo? O celular atual é desconectado.`)) return
    try {
      check(await supabase.rpc('liberar_aparelho', { p_colaborador_id: colab.id }))
      toast('Liberado. O próximo celular em que entrar fica vinculado.')
      reload()
    } catch (err) {
      toast(err.message, 'erro')
    }
  }
  const dispensar = async () => {
    check(await supabase.rpc('dispensar_alerta_aparelho', { p_colaborador_id: colab.id }))
    reload()
  }

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    try {
      check(await supabase.rpc('definir_pin', { p_colaborador_id: colab.id, p_pin: pin }))
      toast('PIN definido. Passe para o colaborador.')
      reload()
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  const mensagem = `Olá ${colab.nome.split(' ')[0]}! Seu acesso ao app de ponto da Inova:\n\n📲 ${URL_PONTO}\nCPF: ${colab.cpf}\nPIN: ${pin || '(seu PIN)'}\n\nAbra o link no celular e toque em "Adicionar à tela inicial".`

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          {temPin ? <ShieldCheck className="size-5 text-emerald-600" /> : <KeyRound className="size-5 text-amber-600" />}
          <h3 className="font-semibold">{temPin ? 'Acesso liberado' : 'Acesso ainda não liberado'}</h3>
        </div>
        <p className="mb-4 text-sm text-sand-600">
          O colaborador entra no app de ponto com o <b>CPF</b> ({colab.cpf}) e um <b>PIN</b> de 4 a 6 números. No primeiro acesso, o app fica{' '}
          <b>preso ao celular dele</b> — com o mesmo CPF e PIN, ninguém entra de outro aparelho.
        </p>

        {acesso?.tentativa_em && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="size-4" /> Tentativa em outro celular
            </p>
            <p className="mt-1">
              Em {dataHora(acesso.tentativa_em)} alguém acertou o CPF e o PIN, mas de outro aparelho ({acesso.tentativa_desc || 'desconhecido'}) e foi bloqueado.
            </p>
            <p className="mt-1 text-red-800">Se foi ele trocando de celular, toque em “Liberar novo celular”. Se não, troque o PIN.</p>
            <button onClick={dispensar} className="mt-2 text-xs font-medium underline">
              Dispensar aviso
            </button>
          </div>
        )}

        {temPin && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-sand-50 p-3 text-sm">
            <Smartphone className="size-5 shrink-0 text-sand-500" />
            <div className="min-w-0 flex-1 basis-48">
              {acesso.vinculado_em ? (
                <>
                  <p className="font-medium">Vinculado a: {acesso.aparelho || 'celular'}</p>
                  <p className="text-xs text-sand-500">
                    desde {dataHora(acesso.vinculado_em)}
                    {acesso.ultimo_uso && ` · último uso ${dataHora(acesso.ultimo_uso)}`}
                  </p>
                </>
              ) : (
                <p className="text-sand-600">Ainda não entrou em nenhum celular.</p>
              )}
            </div>
            {acesso.vinculado_em && (
              <Button size="sm" variant="secondary" onClick={liberar} className="w-full sm:w-auto">
                Liberar novo celular
              </Button>
            )}
          </div>
        )}
        <form onSubmit={salvar} className="flex flex-wrap items-end gap-2">
          <Input label={temPin ? 'Novo PIN' : 'PIN'} inputMode="numeric" pattern="\d{4,6}" maxLength={6} required value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className="w-32" />
          <Button type="button" variant="secondary" onClick={gerar}>
            Gerar
          </Button>
          <Button type="submit" loading={salvando} disabled={pin.length < 4}>
            Salvar PIN
          </Button>
        </form>

        {pin.length >= 4 && (
          <div className="mt-5 rounded-lg bg-sand-50 p-3">
            <p className="mb-2 text-xs font-medium text-sand-500">Mensagem para enviar no WhatsApp</p>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm">{mensagem}</pre>
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  navigator.clipboard.writeText(mensagem)
                  toast('Mensagem copiada')
                }}
              >
                <Copy className="size-4" /> Copiar
              </Button>
              {colab.telefone && (
                <a
                  className="inline-flex h-8 items-center gap-2 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://wa.me/55${colab.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(mensagem)}`}
                >
                  <Smartphone className="size-4" /> Abrir WhatsApp
                </a>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="mb-1 font-semibold">Obras em que pode bater ponto</h3>
        <p className="mb-4 text-sm text-sand-500">Para mudar, abra a obra e mexa na aba Equipe.</p>
        {obras.length === 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Não está em nenhuma obra ativa — não vai conseguir bater ponto.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {obras.map((o) => (
              <li key={o.id}>
                <Link to={`/obras/${o.id}`} className="flex items-center gap-2 rounded-lg border border-sand-200 px-3 py-2 text-sm hover:bg-sand-50">
                  <HardHat className="size-4 text-brand-500" />
                  <span className="flex-1">{o.nome}</span>
                  <Badge tone={STATUS_OBRA[o.status].tone}>{STATUS_OBRA[o.status].label}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Horas({ colabId }) {
  const [mes, setMes] = useState(() => new Date().toISOString().slice(0, 7))
  const { data: regs, loading } = useData(async () => {
    const [y, m] = mes.split('-').map(Number)
    const ini = new Date(y, m - 1, 1).toISOString()
    const fim = new Date(y, m, 1).toISOString()
    return check(
      await supabase.from('ponto_registros').select('*, colaboradores(nome), obras(nome)').eq('colaborador_id', colabId).gte('registrado_em', ini).lt('registrado_em', fim).order('registrado_em'),
    )
  }, [colabId, mes])

  const dias = regs ? agruparPorDia(regs) : []
  const total = dias.reduce((s, d) => s + d.totalMs, 0)

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-4 py-3">
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="h-9 rounded-lg border border-sand-300 px-2 text-sm" />
        <p className="text-sm">
          <span className="text-sand-500">{dias.length} dia(s) trabalhado(s) · </span>
          <b className="tabular">{duracao(total)}</b>
        </p>
      </div>
      {loading ? <Loading /> : <PontoTabela registros={regs} mostrarColaborador={false} />}
    </Card>
  )
}
