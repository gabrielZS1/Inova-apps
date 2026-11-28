import { useEffect, useState } from 'react'
import { MapPinOff, WifiOff, Clock, Camera, CameraOff, Loader2, ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { agruparPorDia } from '../lib/ponto'
import { data, hora, duracao, dataHora } from '../lib/format'
import { Badge, Empty, Modal } from './ui'

const diaSemana = (dia) => {
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
}

/** Lista de ponto por dia (funciona em qualquer largura de tela). registros precisam de colaboradores(nome) e obras(nome). */
export default function PontoTabela({ registros, mostrarColaborador = true, mostrarObra = true }) {
  const [fotos, setFotos] = useState(null)
  const dias = agruparPorDia(registros).sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0))
  const nome = (id) => registros.find((r) => r.colaborador_id === id)?.colaboradores?.nome ?? '—'

  if (dias.length === 0) return <Empty icon={Clock} title="Sem marcações no período" />

  return (
    <>
      <ul className="divide-y divide-sand-100">
        {dias.map((g) => (
          <li key={`${g.colaborador_id}${g.dia}`} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0">
                <span className="font-medium tabular">{data(g.dia)}</span>
                <span className="ml-1.5 text-sm text-sand-500">{diaSemana(g.dia)}</span>
                {mostrarColaborador && <span className="block font-medium sm:ml-2 sm:inline">{nome(g.colaborador_id)}</span>}
              </p>
              <span className="shrink-0 font-semibold tabular">{duracao(g.totalMs)}</span>
            </div>

            <div className="mt-1.5 flex flex-col gap-1.5">
              {g.periodos.map((p, i) => {
                const obra = (p.entrada || p.saida)?.obras?.nome
                const ultimoAberto = g.aberto && i === g.periodos.length - 1
                const comFoto = [p.entrada, p.saida].filter((r) => r?.foto_path)
                return (
                  <div key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1 tabular">
                      {p.entrada ? hora(p.entrada.registrado_em) : <span className="text-red-600">sem entrada</span>}
                      <ArrowRight className="size-3 text-sand-400" />
                      {p.saida ? (
                        hora(p.saida.registrado_em)
                      ) : (
                        <span className={ultimoAberto ? 'text-emerald-700' : 'text-red-600'}>{ultimoAberto ? 'em andamento' : 'sem saída'}</span>
                      )}
                    </span>
                    {mostrarObra && obra && <span className="min-w-0 truncate text-sand-500">· {obra}</span>}
                    {comFoto.length > 0 && (
                      <button
                        onClick={() => setFotos(comFoto)}
                        className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-100"
                      >
                        <Camera className="size-3" /> ver selfie{comFoto.length > 1 ? 's' : ''}
                      </button>
                    )}
                    {comFoto.length === 0 && [p.entrada, p.saida].some((r) => r?.selfie === 'expirada') && (
                      <span className="text-xs text-sand-400">selfie apagada (32 dias)</span>
                    )}
                    {[p.entrada, p.saida].some((r) => r?.selfie === 'sem_camera') && (
                      <Badge tone="amber">
                        <CameraOff className="size-3" /> sem selfie
                      </Badge>
                    )}
                    {[p.entrada, p.saida].some((r) => r?.selfie === 'pendente' && Date.now() - new Date(r.created_at) > 3600e3) && (
                      <Badge tone="neutral">
                        <CameraOff className="size-3" /> selfie não chegou
                      </Badge>
                    )}
                    {[p.entrada, p.saida].some((r) => r?.dentro_raio === false) && (
                      <Badge tone="amber">
                        <MapPinOff className="size-3" />
                        fora da obra ({Math.round(Math.max(p.entrada?.distancia_m ?? 0, p.saida?.distancia_m ?? 0))} m)
                      </Badge>
                    )}
                    {[p.entrada, p.saida].some((r) => r?.offline) && (
                      <Badge tone="neutral">
                        <WifiOff className="size-3" /> sem internet
                      </Badge>
                    )}
                  </div>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
      {fotos && <FotosModal registros={fotos} nome={nome(fotos[0].colaborador_id)} onClose={() => setFotos(null)} />}
    </>
  )
}

function FotosModal({ registros, nome, onClose }) {
  return (
    <Modal open onClose={onClose} title={`Selfies — ${nome}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        {registros.map((r) => (
          <figure key={r.id}>
            <FotoAssinada path={r.foto_path} />
            <figcaption className="mt-1.5 text-center text-sm">
              <b>{r.tipo === 'entrada' ? 'Entrada' : 'Saída'}</b> · {dataHora(r.registrado_em)}
              {r.obras?.nome && <span className="block text-sand-500">{r.obras.nome}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </Modal>
  )
}

function FotoAssinada({ path }) {
  const [url, setUrl] = useState(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    let vivo = true
    supabase.storage
      .from('selfies')
      .createSignedUrl(path, 600)
      .then(({ data: d, error }) => vivo && (error ? setErro(true) : setUrl(d.signedUrl)))
    return () => {
      vivo = false
    }
  }, [path])
  return (
    <div className="grid aspect-square w-full place-items-center overflow-hidden rounded-xl bg-sand-100">
      {url ? <img src={url} alt="Selfie da marcação" className="size-full object-cover" /> : erro ? <CameraOff className="size-6 text-sand-400" /> : <Loader2 className="size-6 animate-spin text-sand-400" />}
    </div>
  )
}
