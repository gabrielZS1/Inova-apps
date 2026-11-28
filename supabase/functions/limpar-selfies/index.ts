// Apaga as selfies do ponto com mais de 32 dias (a marcação continua, só a foto sai).
// Chamada todo dia pela tarefa agendada (pg_cron) com o segredo da tabela segredos_internos.
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})
const DIAS = 32

Deno.serve(async (req) => {
  const enviado = req.headers.get('x-segredo') ?? ''
  const { data: seg } = await supabase.from('segredos_internos').select('valor').eq('nome', 'limpeza_selfies').single()
  if (!seg || enviado.length < 32 || enviado !== seg.valor) return new Response('nao autorizado', { status: 401 })

  const limite = new Date(Date.now() - DIAS * 864e5).toISOString()
  let apagadas = 0
  // em lotes de 100 até acabar
  for (let rodada = 0; rodada < 50; rodada++) {
    const { data: regs, error } = await supabase
      .from('ponto_registros')
      .select('id, foto_path')
      .not('foto_path', 'is', null)
      .lt('registrado_em', limite)
      .limit(100)
    if (error) return new Response(JSON.stringify({ erro: error.message }), { status: 500 })
    if (!regs?.length) break
    const rm = await supabase.storage.from('selfies').remove(regs.map((r) => r.foto_path))
    if (rm.error) return new Response(JSON.stringify({ erro: rm.error.message, apagadas }), { status: 500 })
    await supabase.from('ponto_registros').update({ foto_path: null, selfie: 'expirada' }).in('id', regs.map((r) => r.id))
    apagadas += regs.length
  }
  return new Response(JSON.stringify({ apagadas, antes_de: limite }), { headers: { 'Content-Type': 'application/json' } })
})
