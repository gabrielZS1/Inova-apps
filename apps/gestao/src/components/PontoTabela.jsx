import { MapPinOff, WifiOff, Clock } from 'lucide-react'
import { agruparPorDia } from '../lib/ponto'
import { data, hora, duracao } from '../lib/format'
import { Badge, Empty } from './ui'

const diaSemana = (dia) => {
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
}

/** Tabela de ponto por dia. registros precisam de colaboradores(nome) e obras(nome). */
export default function PontoTabela({ registros, mostrarColaborador = true, mostrarObra = true }) {
  const dias = agruparPorDia(registros).sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0))
  const nome = (id) => registros.find((r) => r.colaborador_id === id)?.colaboradores?.nome ?? '—'

  if (dias.length === 0) return <Empty icon={Clock} title="Sem marcações no período" />

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-sand-200 text-left text-xs uppercase tracking-wide text-sand-500">
            <th className="px-4 py-2.5 font-medium">Dia</th>
            {mostrarColaborador && <th className="px-4 py-2.5 font-medium">Colaborador</th>}
            <th className="px-4 py-2.5 font-medium">Marcações</th>
            <th className="px-4 py-2.5 text-right font-medium">Horas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand-100">
          {dias.map((g) => (
            <tr key={`${g.colaborador_id}${g.dia}`} className="align-top">
              <td className="whitespace-nowrap px-4 py-3">
                <span className="font-medium tabular">{data(g.dia)}</span>
                <span className="ml-1.5 text-sand-500">{diaSemana(g.dia)}</span>
              </td>
              {mostrarColaborador && <td className="px-4 py-3 font-medium">{nome(g.colaborador_id)}</td>}
              <td className="px-4 py-3">
                <div className="flex flex-col gap-1">
                  {g.periodos.map((p, i) => {
                    const obra = (p.entrada || p.saida)?.obras?.nome
                    return (
                      <div key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="tabular">
                          {p.entrada ? hora(p.entrada.registrado_em) : <span className="text-red-600">sem entrada</span>}
                          {' → '}
                          {p.saida ? hora(p.saida.registrado_em) : <span className={g.aberto && i === g.periodos.length - 1 ? 'text-emerald-700' : 'text-red-600'}>{g.aberto && i === g.periodos.length - 1 ? 'em andamento' : 'sem saída'}</span>}
                        </span>
                        {mostrarObra && obra && <span className="text-sand-500">· {obra}</span>}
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
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular">{duracao(g.totalMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
