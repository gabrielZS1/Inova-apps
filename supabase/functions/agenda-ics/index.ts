// Feed de calendário (.ics) da agenda da Inova.
// O celular "assina" este link e mostra vistorias/reuniões com alarme nativo.
// Acesso: GET /functions/v1/agenda-ics?token=<token secreto da tabela agenda_feed>
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const TIPOS: Record<string, string> = {
  vistoria: 'Vistoria',
  reuniao: 'Reunião',
  visita: 'Visita',
  entrega: 'Entrega',
  outro: 'Compromisso',
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const utc = (d: string | Date) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

// linhas do iCalendar têm no máximo 75 bytes
function dobrar(linha: string) {
  const out: string[] = []
  let atual = ''
  for (const ch of linha) {
    if (new TextEncoder().encode(atual + ch).length > 74) {
      out.push(atual)
      atual = ' ' + ch
    } else atual += ch
  }
  out.push(atual)
  return out.join('\r\n')
}

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get('token') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response('Link inválido', { status: 401 })

  const { data: feed } = await supabase.from('agenda_feed').select('token').eq('id', 1).single()
  if (!feed || feed.token !== token) return new Response('Link inválido ou trocado', { status: 401 })

  const desde = new Date(Date.now() - 90 * 864e5).toISOString()
  const { data: itens, error } = await supabase
    .from('compromissos')
    .select('*, obras(nome, endereco), clientes(nome, telefone), fornecedores(nome, telefone)')
    .gte('inicio', desde)
    .order('inicio')
    .limit(2000)
  if (error) return new Response('Erro ao carregar agenda', { status: 500 })

  const agora = utc(new Date())
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Inova Empreiteira//Agenda//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Inova Empreiteira',
    'X-WR-TIMEZONE:America/Sao_Paulo',
    'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
    'X-PUBLISHED-TTL:PT15M',
  ]

  for (const c of itens ?? []) {
    const fim = c.fim ?? new Date(new Date(c.inicio).getTime() + 60 * 60 * 1000).toISOString()
    const detalhes = [
      c.obras?.nome && `Obra: ${c.obras.nome}`,
      c.clientes?.nome && `Cliente: ${c.clientes.nome}${c.clientes.telefone ? ` (${c.clientes.telefone})` : ''}`,
      c.fornecedores?.nome && `Fornecedor: ${c.fornecedores.nome}${c.fornecedores.telefone ? ` (${c.fornecedores.telefone})` : ''}`,
      c.descricao,
    ].filter(Boolean).join('\n')

    linhas.push(
      'BEGIN:VEVENT',
      `UID:${c.id}@inova-empreiteira`,
      `DTSTAMP:${agora}`,
      `LAST-MODIFIED:${utc(c.updated_at)}`,
      `DTSTART:${utc(c.inicio)}`,
      `DTEND:${utc(fim)}`,
      dobrar(`SUMMARY:${esc(`${c.concluido ? '✓ ' : ''}${TIPOS[c.tipo] ?? 'Compromisso'}: ${c.titulo}`)}`),
    )
    const local = c.local || c.obras?.endereco
    if (local) linhas.push(dobrar(`LOCATION:${esc(local)}`))
    if (detalhes) linhas.push(dobrar(`DESCRIPTION:${esc(detalhes)}`))
    if (c.concluido) linhas.push('STATUS:CONFIRMED')
    if (c.lembrete_min != null && !c.concluido) {
      linhas.push('BEGIN:VALARM', 'ACTION:DISPLAY', dobrar(`DESCRIPTION:${esc(c.titulo)}`), `TRIGGER:-PT${c.lembrete_min}M`, 'END:VALARM')
    }
    linhas.push('END:VEVENT')
  }
  linhas.push('END:VCALENDAR')

  return new Response(linhas.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="inova-agenda.ics"',
      'Cache-Control': 'no-cache',
    },
  })
})
