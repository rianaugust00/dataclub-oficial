"use client";
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function SignOutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  return <div><button disabled={pending} className="text-sm text-gray-light hover:text-white disabled:opacity-50" onClick={async () => {
    setPending(true); setError(false)
    try {
      const { error } = await createClient().auth.signOut({ scope: 'local' })
      if (error) throw error
      window.location.assign('/login')
    } catch { setError(true); setPending(false) }
  }}>{pending ? 'Saindo…' : 'Sair'}</button>{error && <p role="alert" className="text-xs text-negative">Não foi possível sair. Tente novamente.</p>}</div>
}
