export const TIPOS_AGENDA = {
  vistoria: { label: 'Vistoria', cor: 'bg-brand-500', tone: 'brand' },
  reuniao: { label: 'Reunião', cor: 'bg-sky-500', tone: 'blue' },
  visita: { label: 'Visita', cor: 'bg-emerald-500', tone: 'green' },
  entrega: { label: 'Entrega', cor: 'bg-amber-500', tone: 'amber' },
  outro: { label: 'Outro', cor: 'bg-sand-400', tone: 'neutral' },
}

export const LEMBRETES = [
  { v: '', label: 'Sem lembrete' },
  { v: 15, label: '15 minutos antes' },
  { v: 30, label: '30 minutos antes' },
  { v: 60, label: '1 hora antes' },
  { v: 120, label: '2 horas antes' },
  { v: 1440, label: '1 dia antes' },
]

export const FEED_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agenda-ics`

const utc = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s = '') => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const fimDe = (c) => c.fim ?? new Date(new Date(c.inicio).getTime() + 3600e3).toISOString()
const titulo = (c) => `${TIPOS_AGENDA[c.tipo]?.label ?? 'Compromisso'}: ${c.titulo}`
const localDe = (c) => c.local || c.obras?.endereco || ''
const detalhes = (c) =>
  [c.obras?.nome && `Obra: ${c.obras.nome}`, c.clientes?.nome && `Cliente: ${c.clientes.nome}`, c.fornecedores?.nome && `Fornecedor: ${c.fornecedores.nome}`, c.descricao]
    .filter(Boolean)
    .join('\n')

/** Baixa um .ics com o compromisso — abre direto no calendário do celular (com alarme). */
export function baixarIcs(c) {
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Inova Empreiteira//Agenda//PT-BR', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${c.id}@inova-empreiteira`,
    `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(c.inicio)}`,
    `DTEND:${utc(fimDe(c))}`,
    `SUMMARY:${esc(titulo(c))}`,
  ]
  if (localDe(c)) linhas.push(`LOCATION:${esc(localDe(c))}`)
  if (detalhes(c)) linhas.push(`DESCRIPTION:${esc(detalhes(c))}`)
  if (c.lembrete_min != null) linhas.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(c.titulo)}`, `TRIGGER:-PT${c.lembrete_min}M`, 'END:VALARM')
  linhas.push('END:VEVENT', 'END:VCALENDAR')

  const blob = new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${c.titulo.normalize('NFD').replace(/[^\w]+/g, '-').slice(0, 40) || 'compromisso'}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Link "adicionar ao Google Agenda" */
export const linkGoogle = (c) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(titulo(c))}&dates=${utc(c.inicio)}/${utc(fimDe(c))}&details=${encodeURIComponent(detalhes(c))}&location=${encodeURIComponent(localDe(c))}&ctz=America/Sao_Paulo`
