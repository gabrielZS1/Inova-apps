import { useState } from 'react'
import { Plus, Clock } from 'lucide-react'
import { supabase, check } from '../lib/supabase'
import { useData } from '../lib/useData'
import { agruparPorDia } from '../lib/ponto'
import { duracao } from '../lib/format'
import { PageHeader, Button, Card, Loading, ErrorBox, Select, Modal, Input, Avatar, Empty } from '../components/ui'
import { useToast } from '../components/toast'
import PontoTabela from '../components/PontoTabela'

export default function Ponto() {
  const [mes, setMes] = useState(() => new Date().toISOString().slice(0, 7))
  const [colab, setColab] = useState('')
  const [obra, setObra] = useState('')
  const [ajuste, setAjuste] = useState(false)

  const { data: listas } = useData(async () => {
    const [c, o] = await Promise.all([
      supabase.from('colaboradores').select('id, nome').order('nome'),
      supabase.from('obras').select('id, nome').order('nome'),
    ])
    return { colabs: check(c), obras: check(o) }
  })

  const { data: regs, loading, error, reload } = useData(async () => {
    const [y, m] = mes.split('-').map(Number)
    let q = supabase
      .from('ponto_registros')
      .select('*, colaboradores(nome), obras(nome)')
      .gte('registrado_em', new Date(y, m - 1, 1).toISOString())
      .lt('registrado_em', new Date(y, m, 1).toISOString())
      .order('registrado_em')
    if (colab) q = q.eq('colaborador_id', colab)
    if (obra) q = q.eq('obra_id', obra)
    return check(await q)
  }, [mes, colab, obra])

  const dias = regs ? agruparPorDia(regs) : []
  const resumo = Object.values(
    dias.reduce((acc, d) => {
      const r = (acc[d.colaborador_id] ??= { id: d.colaborador_id, nome: regs.find((x) => x.colaborador_id === d.colaborador_id)?.colaboradores?.nome, dias: 0, ms: 0, alertas: 0 })
      r.dias += 1
      r.ms += d.totalMs
      if (d.foraDoRaio || (d.incompleto && !d.aberto)) r.alertas += 1
      return acc
    }, {}),
  ).sort((a, b) => b.ms - a.ms)

  return (
    <>
      <PageHeader
        title="Ponto"
        subtitle="Marcações feitas pela equipe no app de ponto."
        actions={
          <Button variant="secondary" onClick={() => setAjuste(true)}>
            <Plus className="size-4" /> Lançar marcação
          </Button>
        }
      />

      <Card className="mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-sand-700">Mês</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="h-10 rounded-lg border border-sand-300 bg-white px-3" />
        </label>
        <Select label="Colaborador" value={colab} onChange={(e) => setColab(e.target.value)}>
          <option value="">Todos</option>
          {listas?.colabs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
        <Select label="Obra" value={obra} onChange={(e) => setObra(e.target.value)}>
          <option value="">Todas</option>
          {listas?.obras.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
      </Card>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !regs ? (
        <Loading />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="h-fit">
            <h2 className="border-b border-sand-200 px-4 py-3 font-semibold">Resumo do mês</h2>
            {resumo.length === 0 ? (
              <Empty icon={Clock} title="Sem horas no período" />
            ) : (
              <ul className="divide-y divide-sand-100">
                {resumo.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => setColab(r.id === colab ? '' : r.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sand-50">
                      <Avatar nome={r.nome} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{r.nome}</p>
                        <p className="text-xs text-sand-500">
                          {r.dias} dia(s){r.alertas > 0 && <span className="text-amber-700"> · {r.alertas} p/ conferir</span>}
                        </p>
                      </div>
                      <span className="font-semibold tabular">{duracao(r.ms)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="lg:col-span-2">
            <PontoTabela registros={regs} mostrarColaborador={!colab} mostrarObra={!obra} />
          </Card>
        </div>
      )}

      {ajuste && <AjusteModal listas={listas} onClose={() => setAjuste(false)} onSaved={reload} />}
    </>
  )
}

function AjusteModal({ listas, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ colaborador_id: '', obra_id: '', tipo: 'entrada', dia: new Date().toLocaleDateString('en-CA'), hora: '07:00' })
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true)
    try {
      check(
        await supabase.from('ponto_registros').insert({
          colaborador_id: f.colaborador_id,
          obra_id: f.obra_id || null,
          tipo: f.tipo,
          registrado_em: new Date(`${f.dia}T${f.hora}:00`).toISOString(),
        }),
      )
      toast('Marcação lançada')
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
      title="Lançar marcação manual"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="ajuste" loading={salvando}>
            Lançar
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-sand-500">Para quando alguém esqueceu de bater o ponto ou ficou sem celular.</p>
      <form id="ajuste" onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Select label="Colaborador" required value={f.colaborador_id} onChange={set('colaborador_id')} className="sm:col-span-2">
          <option value="">Escolha…</option>
          {listas?.colabs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
        <Select label="Obra" value={f.obra_id} onChange={set('obra_id')} className="sm:col-span-2">
          <option value="">—</option>
          {listas?.obras.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </Select>
        <Select label="Tipo" value={f.tipo} onChange={set('tipo')}>
          <option value="entrada">Entrada</option>
          <option value="saida">Saída</option>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input label="Dia" type="date" required value={f.dia} onChange={set('dia')} />
          <Input label="Hora" type="time" required value={f.hora} onChange={set('hora')} />
        </div>
      </form>
    </Modal>
  )
}
