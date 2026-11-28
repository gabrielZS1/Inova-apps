import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [state, setState] = useState({ session: null, isAdmin: false, loading: true })

  useEffect(() => {
    const verificar = async (session) => {
      if (!session) return setState({ session: null, isAdmin: false, loading: false })
      const { data } = await supabase.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle()
      setState({ session, isAdmin: Boolean(data), loading: false })
    }
    supabase.auth.getSession().then(({ data }) => verificar(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === 'SIGNED_IN' || evento === 'SIGNED_OUT') setTimeout(() => verificar(session), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
