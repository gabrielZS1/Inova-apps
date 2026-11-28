import { useState } from 'react'
import { supabase, check } from '../lib/supabase'
import { cpf as fmtCpf, telefone as fmtTel, cep as fmtCep, validaCpf } from '../lib/format'
import { Input, Select, Textarea, Button } from '../components/ui'
import { useToast } from '../components/toast'

export const vazioColab = {
  nome: '', cpf: '', funcao: '', salario: '', tipo_salario: 'mensal', periodicidade_pagamento: 'mensal', chave_pix: '', telefone: '', email: '', contato_emergencia: '', contato_emergencia_tel: '',
  cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', data_admissao: '', ativo: true, observacoes: '',
}

export const FUNCOES = ['Pedreiro', 'Servente', 'Mestre de obras', 'Encarregado', 'Eletricista', 'Encanador', 'Pintor', 'Carpinteiro', 'Armador', 'Gesseiro', 'Azulejista']

/** Formulário completo do colaborador. completo=false mostra só o básico (cadastro rápido). */
export default function ColaboradorForm({ colaborador, completo = true, onSaved, onCancel }) {
  const toast = useToast()
  const [f, setF] = useState(() => {
    const base = { ...vazioColab }
    if (colaborador) for (const k of Object.keys(base)) base[k] = colaborador[k] ?? base[k]
    return base
  })
  const [salvando, setSalvando] = useState(false)
  const set = (k, fmt) => (e) => setF((s) => ({ ...s, [k]: fmt ? fmt(e.target.value) : e.target.value }))

  const buscarCep = async (valor) => {
    const d = valor.replace(/\D/g, '')
    if (d.length !== 8) return
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json()
      if (!r.erro) setF((s) => ({ ...s, logradouro: r.logradouro || s.logradouro, bairro: r.bairro || s.bairro, cidade: r.localidade || s.cidade, uf: r.uf || s.uf }))
    } catch {
      /* sem internet: preenche à mão */
    }
  }

  const salvar = async (e) => {
    e.preventDefault()
    if (!validaCpf(f.cpf)) return toast('CPF inválido. Confira os números.', 'erro')
    for (const [campo, nome] of [['telefone', 'Telefone'], ['contato_emergencia_tel', 'Telefone de emergência']]) {
      const n = f[campo].replace(/\D/g, '').length
      if (n && n < 10) return toast(`${nome} incompleto (DDD + número)`, 'erro')
    }
    if (f.cep && f.cep.replace(/\D/g, '').length !== 8) return toast('CEP incompleto', 'erro')
    setSalvando(true)
    const payload = { ...f, salario: f.salario === '' ? null : Number(f.salario), data_admissao: f.data_admissao || null }
    try {
      const salvo = colaborador?.id
        ? check(await supabase.from('colaboradores').update(payload).eq('id', colaborador.id).select().single())
        : check(await supabase.from('colaboradores').insert(payload).select().single())
      toast('Colaborador salvo')
      onSaved?.(salvo)
    } catch (err) {
      toast(err.message, 'erro')
    }
    setSalvando(false)
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-6">
      <Secao titulo="Dados pessoais">
        <Input label="Nome completo" required value={f.nome} onChange={set('nome')} className="sm:col-span-2" />
        <Input
          label="CPF"
          required
          inputMode="numeric"
          maxLength={14}
          placeholder="000.000.000-00"
          value={f.cpf}
          onChange={set('cpf', fmtCpf)}
          error={f.cpf.replace(/\D/g, '').length === 11 && !validaCpf(f.cpf) ? 'CPF inválido' : undefined}
          hint="Usado para entrar no app de ponto"
        />
        <Input label="Telefone / WhatsApp" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 00000-0000" value={f.telefone} onChange={set('telefone', fmtTel)} />
        {completo && (
          <>
            <Input label="E-mail" type="email" maxLength={120} placeholder="nome@email.com" value={f.email} onChange={set('email')} className="sm:col-span-2" />
            <Input label="Contato de emergência" placeholder="Nome (ex.: Maria — esposa)" maxLength={80} value={f.contato_emergencia} onChange={set('contato_emergencia')} />
            <Input label="Telefone de emergência" type="tel" inputMode="tel" maxLength={15} placeholder="(00) 00000-0000" value={f.contato_emergencia_tel} onChange={set('contato_emergencia_tel', fmtTel)} />
          </>
        )}
      </Secao>

      <Secao titulo="Trabalho">
        <Field2 label="Função">
          <input list="funcoes" maxLength={60} value={f.funcao} onChange={set('funcao')} className="h-10 w-full rounded-lg border border-sand-300 bg-white px-3 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20" placeholder="Ex.: Pedreiro" />
          <datalist id="funcoes">
            {FUNCOES.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </Field2>
        <Input label="Data de admissão" type="date" value={f.data_admissao} onChange={set('data_admissao')} />
        <Input label="Salário (R$)" type="number" step="0.01" min="0" value={f.salario} onChange={set('salario')} />
        <Select label="O salário é" value={f.tipo_salario} onChange={set('tipo_salario')}>
          <option value="mensal">Por mês (valor fixo)</option>
          <option value="diaria">Por diária</option>
          <option value="hora">Por hora</option>
        </Select>
        <Select label="Recebe" value={f.periodicidade_pagamento} onChange={set('periodicidade_pagamento')} hint={f.tipo_salario === 'mensal' && f.periodicidade_pagamento === 'quinzenal' ? 'Metade do salário em cada quinzena' : undefined}>
          <option value="mensal">Por mês</option>
          <option value="quinzenal">Por quinzena (dia 15 e fim do mês)</option>
          <option value="semanal">Por semana</option>
        </Select>
        <Input label="Chave Pix" maxLength={80} placeholder="CPF, celular, e-mail ou aleatória" value={f.chave_pix} onChange={set('chave_pix')} />
        {completo && colaborador?.id && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={f.ativo} onChange={(e) => setF((s) => ({ ...s, ativo: e.target.checked }))} className="size-4 accent-brand-500" />
            Colaborador ativo (desmarque se saiu da empresa — o acesso ao ponto é bloqueado)
          </label>
        )}
      </Secao>

      {completo && (
        <Secao titulo="Endereço">
          <Input label="CEP" inputMode="numeric" maxLength={9} placeholder="00000-000" value={f.cep} onChange={(e) => { const v = fmtCep(e.target.value); setF((s) => ({ ...s, cep: v })); buscarCep(v) }} hint="Preenche o resto sozinho" />
          <Input label="Rua" maxLength={120} value={f.logradouro} onChange={set('logradouro')} />
          <Input label="Número" maxLength={10} value={f.numero} onChange={set('numero')} />
          <Input label="Complemento" maxLength={60} value={f.complemento} onChange={set('complemento')} />
          <Input label="Bairro" maxLength={80} value={f.bairro} onChange={set('bairro')} />
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            <Input label="Cidade" maxLength={80} value={f.cidade} onChange={set('cidade')} />
            <Input label="UF" maxLength={2} placeholder="SP" value={f.uf} onChange={(e) => setF((s) => ({ ...s, uf: e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase() }))} />
          </div>
          <Textarea label="Observações" value={f.observacoes} onChange={set('observacoes')} className="sm:col-span-2" />
        </Secao>
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" loading={salvando}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

function Secao({ titulo, children }) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sand-500">{titulo}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function Field2({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-sand-700">{label}</span>
      {children}
    </label>
  )
}
