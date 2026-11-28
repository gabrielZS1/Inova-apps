import { agruparPorDia } from './ponto'

const iso = (d) => d.toLocaleDateString('en-CA')
const fimDoMes = (y, m) => new Date(y, m + 1, 0)

/** Períodos prontos para escolher na folha. */
export function periodosSugeridos(hoje = new Date()) {
  const y = hoje.getFullYear()
  const m = hoje.getMonth()
  const d = hoje.getDate()
  const q1 = { ini: new Date(y, m, 1), fim: new Date(y, m, 15) }
  const q2 = { ini: new Date(y, m, 16), fim: fimDoMes(y, m) }
  const qAnt = d <= 15 ? { ini: new Date(y, m - 1, 16), fim: fimDoMes(y, m - 1) } : q1
  const qAtual = d <= 15 ? q1 : q2
  const seg = new Date(y, m, d - ((hoje.getDay() + 6) % 7))
  const fmt = (p) => `${p.ini.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} a ${p.fim.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
  const lista = [
    { id: 'q_atual', tipo: 'quinzenal', nome: 'Quinzena atual', ...qAtual },
    { id: 'q_ant', tipo: 'quinzenal', nome: 'Quinzena anterior', ...qAnt },
    { id: 'm_atual', tipo: 'mensal', nome: 'Mês atual', ini: new Date(y, m, 1), fim: fimDoMes(y, m) },
    { id: 'm_ant', tipo: 'mensal', nome: 'Mês anterior', ini: new Date(y, m - 1, 1), fim: fimDoMes(y, m - 1) },
    { id: 's_atual', tipo: 'semanal', nome: 'Semana atual', ini: seg, fim: new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6) },
    { id: 's_ant', tipo: 'semanal', nome: 'Semana anterior', ini: new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() - 7), fim: new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() - 1) },
  ]
  return lista.map((p) => ({ ...p, ini: iso(p.ini), fim: iso(p.fim), rotulo: `${p.nome} (${fmt(p)})` }))
}

/**
 * Calcula o valor base do período a partir do salário e do ponto.
 * registros = marcações do colaborador no período.
 */
export function calcularBase(colab, registros, periodicidade) {
  const dias = agruparPorDia(registros)
  const diasTrabalhados = dias.filter((d) => d.registros.length > 0).length
  const horas = Math.round((dias.reduce((s, d) => s + d.totalMs, 0) / 3600e3) * 100) / 100
  const sal = Number(colab.salario) || 0
  let base = 0
  let explicacao = ''
  if (colab.tipo_salario === 'diaria') {
    base = diasTrabalhados * sal
    explicacao = `${diasTrabalhados} diária(s) × ${moeda(sal)}`
  } else if (colab.tipo_salario === 'hora') {
    base = horas * sal
    explicacao = `${horas.toLocaleString('pt-BR')} h × ${moeda(sal)}`
  } else {
    const fator = periodicidade === 'quinzenal' ? 0.5 : periodicidade === 'semanal' ? 12 / 52 : 1
    base = sal * fator
    explicacao = periodicidade === 'quinzenal' ? `metade do salário (${moeda(sal)})` : periodicidade === 'semanal' ? `salário ${moeda(sal)} ÷ semanas do mês` : 'salário do mês'
  }
  return { base: Math.round(base * 100) / 100, diasTrabalhados, horas, explicacao }
}

const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
