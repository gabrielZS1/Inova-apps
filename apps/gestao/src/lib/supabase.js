import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

/** Lança erro amigável se a resposta do Supabase tiver erro. */
export function check({ data, error }) {
  if (error) throw new Error(traduzErro(error.message))
  return data
}

export function traduzErro(msg = '') {
  if (msg.includes('duplicate key') && msg.includes('cpf')) return 'Já existe um colaborador com este CPF.'
  if (msg.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (msg.includes('User already registered')) return 'Este e-mail já tem cadastro.'
  if (msg.includes('Password should be')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (msg.includes('Failed to fetch')) return 'Sem conexão com a internet.'
  return msg
}
