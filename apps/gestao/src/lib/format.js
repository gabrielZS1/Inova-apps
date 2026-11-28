export const TZ = 'America/Sao_Paulo'

export const brl = (v) =>
  v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const data = (d) => {
  if (!d) return '—'
  // datas "YYYY-MM-DD" sem horário: não converter fuso
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, dd] = d.split('-')
    return `${dd}/${m}/${y}`
  }
  return new Date(d).toLocaleDateString('pt-BR', { timeZone: TZ })
}

export const hora = (d) =>
  d ? new Date(d).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '—'

export const dataHora = (d) => (d ? `${data(d)} ${hora(d)}` : '—')

/** Dia (YYYY-MM-DD) no fuso de São Paulo */
export const diaSP = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })

export const hojeSP = () => diaSP(new Date())

export const duracao = (ms) => {
  if (!ms || ms < 0) return '0h00'
  const min = Math.round(ms / 60000)
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

export const cpf = (v = '') => {
  const d = v.replace(/\D/g, '').slice(0, 11)
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export const telefone = (v = '') => {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2')
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2')
}

export const cep = (v = '') => v.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2')

export const iniciais = (nome = '') =>
  nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')

export const tamanhoArquivo = (b) => {
  if (!b) return ''
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}
