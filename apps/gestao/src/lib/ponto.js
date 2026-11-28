import { diaSP } from './format'

/**
 * Agrupa registros de ponto por colaborador + dia e calcula as horas,
 * pareando entrada -> saída na ordem em que aconteceram.
 * Retorna [{ colaborador_id, dia, registros, periodos:[{entrada,saida}], totalMs, aberto, foraDoRaio }]
 */
export function agruparPorDia(registros) {
  const grupos = new Map()
  const ordenados = [...registros].sort((a, b) => new Date(a.registrado_em) - new Date(b.registrado_em))
  for (const r of ordenados) {
    const chave = `${r.colaborador_id}|${diaSP(r.registrado_em)}`
    if (!grupos.has(chave)) {
      grupos.set(chave, { colaborador_id: r.colaborador_id, dia: diaSP(r.registrado_em), registros: [] })
    }
    grupos.get(chave).registros.push(r)
  }

  return [...grupos.values()].map((g) => {
    const periodos = []
    let atual = null
    for (const r of g.registros) {
      if (r.tipo === 'entrada') {
        if (atual) periodos.push(atual) // entrada sem saída
        atual = { entrada: r, saida: null }
      } else if (atual) {
        atual.saida = r
        periodos.push(atual)
        atual = null
      } else {
        periodos.push({ entrada: null, saida: r }) // saída sem entrada
      }
    }
    if (atual) periodos.push(atual)

    const totalMs = periodos.reduce(
      (s, p) => (p.entrada && p.saida ? s + (new Date(p.saida.registrado_em) - new Date(p.entrada.registrado_em)) : s),
      0,
    )
    const ultimo = periodos[periodos.length - 1]
    return {
      ...g,
      periodos,
      totalMs,
      aberto: Boolean(ultimo?.entrada && !ultimo.saida),
      incompleto: periodos.some((p) => !p.entrada || !p.saida),
      foraDoRaio: g.registros.some((r) => r.dentro_raio === false),
    }
  })
}
