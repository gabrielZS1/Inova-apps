// Recebe a selfie tirada no app de ponto e guarda no bucket privado "selfies".
// POST { token, registro_id, foto }  (foto = WebP ou JPEG em base64, sem o prefixo data:)
// Só aceita se o token for de uma sessão válida e a marcação for do mesmo colaborador.
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' })

  let body: { token?: string; registro_id?: string; foto?: string }
  try {
    body = await req.json()
  } catch {
    return resposta(400, { erro: 'Requisição inválida' })
  }
  const { token, registro_id, foto } = body
  if (!token || !UUID.test(token) || !registro_id || !UUID.test(registro_id) || typeof foto !== 'string') {
    return resposta(400, { erro: 'Dados incompletos' })
  }
  if (foto.length > 280_000) return resposta(413, { erro: 'Foto muito grande' })

  // sessão válida de colaborador ativo
  const { data: sessao } = await supabase
    .from('ponto_sessoes')
    .select('colaborador_id, colaboradores!inner(ativo)')
    .eq('token', token)
    .maybeSingle()
  if (!sessao || !(sessao as any).colaboradores?.ativo) return resposta(401, { erro: 'SESSAO_INVALIDA' })

  // a marcação precisa ser do mesmo colaborador, estar esperando foto e ser recente
  const { data: reg } = await supabase
    .from('ponto_registros')
    .select('id, colaborador_id, selfie, created_at')
    .eq('id', registro_id)
    .maybeSingle()
  if (!reg || reg.colaborador_id !== sessao.colaborador_id) return resposta(403, { erro: 'Marcação não encontrada' })
  if (reg.selfie === 'ok') return resposta(200, { ok: true, ja_enviada: true })
  if (Date.now() - new Date(reg.created_at).getTime() > 72 * 3600e3) return resposta(410, { erro: 'Marcação antiga demais' })

  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0))
  } catch {
    return resposta(400, { erro: 'Foto inválida' })
  }
  // aceita só JPEG (FF D8 FF) ou WebP (RIFF....WEBP), entre 500 bytes e 200 KB
  const ehJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const ehWebp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  if (bytes.length < 500 || bytes.length > 200_000 || (!ehJpeg && !ehWebp)) return resposta(400, { erro: 'Foto inválida' })

  const path = `${reg.colaborador_id}/${reg.id}.${ehWebp ? 'webp' : 'jpg'}`
  const up = await supabase.storage.from('selfies').upload(path, bytes, { contentType: ehWebp ? 'image/webp' : 'image/jpeg', upsert: true })
  if (up.error) return resposta(500, { erro: 'Falha ao guardar a foto' })

  await supabase.from('ponto_registros').update({ foto_path: path, selfie: 'ok' }).eq('id', reg.id)
  return resposta(200, { ok: true })
})
