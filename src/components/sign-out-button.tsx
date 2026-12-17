"use client";
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function SignOutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  return <>
    <button disabled={pending} onClick={async () => {
      setPending(true); setError(false)
      try {
        const { error } = await createClient().auth.signOut({ scope: 'local' })
        if (error) throw error
        window.location.assign('/login')
      } catch { setError(true); setPending(false) }
    }}>{pending ? 'Saindo…' : 'Sair'}</button>
    {error && <span role="alert" style={{ color: 'var(--pen)', fontSize: '0.8125rem' }}>Não foi possível sair. Tente novamente.</span>}
  </>
}
