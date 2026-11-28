/**
 * Abre uma página limpa com o logo da Inova e manda imprimir
 * (no celular/computador dá para "Salvar como PDF").
 */
export function imprimir(titulo, corpoHtml) {
  const logo = `${location.origin}/logo.png`
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<style>
  *{box-sizing:border-box} body{font-family:"Segoe UI",Roboto,Arial,sans-serif;color:#1e1c19;margin:0;padding:28px;font-size:13px;line-height:1.45}
  .topo{display:flex;align-items:center;gap:16px;border-bottom:3px solid #e8683a;padding-bottom:14px;margin-bottom:20px}
  .topo img{height:70px} .topo .emp{flex:1} .topo h1{margin:0;font-size:20px;color:#e8683a;letter-spacing:.5px}
  .topo .doc{text-align:right} .topo .doc b{display:block;font-size:16px}
  h2{font-size:14px;margin:22px 0 8px;color:#5f5950;text-transform:uppercase;letter-spacing:.6px}
  table{width:100%;border-collapse:collapse} th,td{padding:7px 8px;border-bottom:1px solid #e8e4dd;text-align:left;vertical-align:top}
  th{background:#f4f2ee;font-size:11px;text-transform:uppercase;color:#5f5950} .num{text-align:right;white-space:nowrap}
  .total td{font-weight:700;font-size:15px;border-bottom:none} .muted{color:#7d766b} .box{background:#faf9f7;border:1px solid #e8e4dd;border-radius:8px;padding:12px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px} .assin{margin-top:60px;display:grid;grid-template-columns:1fr 1fr;gap:40px;text-align:center}
  .assin div{border-top:1px solid #1e1c19;padding-top:6px} .rodape{margin-top:30px;font-size:11px;color:#7d766b;text-align:center}
  @media print{body{padding:0} @page{margin:14mm}}
  @media (max-width:600px){.grid{grid-template-columns:1fr} body{padding:14px}}
</style></head><body>
<div class="topo"><img src="${logo}" alt=""><div class="emp"><h1>INOVA EMPREITEIRA</h1></div><div class="doc"><b>${esc(titulo)}</b><span class="muted">${new Date().toLocaleDateString('pt-BR')}</span></div></div>
${corpoHtml}
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
</body></html>`
  const w = window.open('', '_blank')
  if (!w) return alert('Permita abrir janelas (pop-up) para imprimir.')
  w.document.open()
  w.document.write(html)
  w.document.close()
}

export const esc = (s = '') =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Valor por extenso (reais), para recibos. */
export function porExtenso(valor) {
  const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove']
  const d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa']
  const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos']
  const ate999 = (n) => {
    if (n === 100) return 'cem'
    const partes = []
    if (n >= 100) partes.push(c[Math.floor(n / 100)])
    const r = n % 100
    if (r >= 20) partes.push(d[Math.floor(r / 10)] + (r % 10 ? ' e ' + u[r % 10] : ''))
    else if (r > 0) partes.push(u[r])
    return partes.join(' e ')
  }
  const inteiro = Math.floor(valor)
  const cent = Math.round((valor - inteiro) * 100)
  const mil = Math.floor(inteiro / 1000)
  const resto = inteiro % 1000
  const txt = []
  if (mil) txt.push(mil === 1 ? 'mil' : `${ate999(mil)} mil`)
  if (resto) txt.push(ate999(resto))
  let reais = txt.join(resto && (resto < 100 || resto % 100 === 0) ? ' e ' : ' ')
  if (inteiro) reais += inteiro === 1 ? ' real' : ' reais'
  const centavos = cent ? `${ate999(cent)} centavo${cent > 1 ? 's' : ''}` : ''
  return [reais, centavos].filter(Boolean).join(' e ') || 'zero reais'
}
