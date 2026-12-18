"use client";

import { useState } from 'react'
import Link from 'next/link'
import Logo from '@/components/logo'
import { createClient } from '@/lib/supabase/client'
import { DRAFT_KEY, parseDraft } from '@/lib/research-draft'
import { newPasswordIssue, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/password'
import { SUPABASE_MISSING, supabaseConfigured } from '@/lib/supabase/config'
import ui from './forms.module.css'

export default function AuthForm({ mode, next, confirmationError = false }: {
  mode: 'login' | 'signup'; next: string; confirmationError?: boolean
}) {
  const signup = mode === 'signup'
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const configured = supabaseConfigured()
  const [error, setError] = useState(!configured ? SUPABASE_MISSING
    : !confirmationError ? ''
    : next === '/redefinir-senha' ? 'O link para redefinir a senha é inválido ou expirou. Peça um novo abaixo e abra-o neste mesmo navegador.'
    : 'Não foi possível concluir a confirmação. Se seu e-mail já foi confirmado, entre abaixo. Caso contrário, reenvie a confirmação.')
  const [email, setEmail] = useState('')

  function destination() {
    try {
      if (parseDraft(JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'))) return '/pesquisas/continuar'
    } catch { /* Fall back to the validated server destination. */ }
    return next
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!configured) { setError(SUPABASE_MISSING); return }
    const form = new FormData(event.currentTarget)
    if (signup) {
      const issue = newPasswordIssue(String(form.get('password') || ''), String(form.get('confirmation') || ''))
      if (issue) { setError(issue); setMessage(''); return }
    }
    setPending(true); setError(''); setMessage('')
    try {
      const supabase = createClient()
      const credentials = { email: email.trim(), password: String(form.get('password') || '') }
      const target = destination()
      const result = signup
        ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin + '/auth/callback?next=' + encodeURIComponent(target) } })
        : await supabase.auth.signInWithPassword(credentials)
      if (result.error) {
        const code = result.error.code
        setError(code === 'invalid_credentials' ? 'E-mail ou senha incorretos.'
          : code === 'email_not_confirmed' ? 'Confirme seu e-mail antes de entrar. Você pode reenviar a confirmação abaixo.'
          : code === 'weak_password' ? 'Escolha uma senha mais forte, com letras, números e símbolos.'
          : code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' ? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
          : 'Não foi possível concluir. Verifique os dados e tente novamente.')
      } else if (result.data.session) {
        window.location.assign(target)
        return
      } else {
        setMessage('Confira sua caixa de entrada e confirme o e-mail para continuar. Se já tem conta, use “Já tenho conta”. Seu rascunho continua salvo neste navegador.')
      }
    } catch { setError('Não foi possível conectar. Verifique sua conexão e tente novamente.') }
    setPending(false)
  }

  async function recover() {
    if (!configured) { setError(SUPABASE_MISSING); return }
    if (!email.trim()) { setError('Informe seu e-mail para receber o link de nova senha.'); return }
    setPending(true); setError(''); setMessage('')
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + '/auth/callback?next=' + encodeURIComponent('/redefinir-senha'),
      })
      if (error) setError('Não foi possível enviar agora. Aguarde alguns minutos e tente novamente.')
      else setMessage('Se houver uma conta com esse e-mail, você receberá um link para criar uma nova senha. Abra-o neste mesmo navegador.')
    } catch { setError('Não foi possível conectar. Tente novamente.') }
    setPending(false)
  }

  async function resend() {
    if (!configured) { setError(SUPABASE_MISSING); return }
    if (!email.trim()) { setError('Informe seu e-mail para reenviar a confirmação.'); return }
    setPending(true); setError(''); setMessage('')
    try {
      const { error } = await createClient().auth.resend({
        type: 'signup', email: email.trim(),
        options: { emailRedirectTo: window.location.origin + '/auth/callback?next=' + encodeURIComponent(destination()) },
      })
      if (error) setError('Não foi possível reenviar agora. Aguarde alguns minutos e tente novamente.')
      else setMessage('Se houver um cadastro pendente, você receberá um novo e-mail de confirmação.')
    } catch { setError('Não foi possível conectar. Tente novamente.') }
    setPending(false)
  }

  return <main className={ui.authPage}>
    <div className={ui.authContainer}>
      <Logo href="/" />
      <div className={ui.card}>
        <div className={ui.heading}>
          <h1 className={ui.title}>{signup ? 'Crie sua conta para continuar' : 'Entre na sua conta'}</h1>
          <p className={ui.description}>{signup ? 'Salve sua pesquisa e continue de onde parou.' : 'Acesse suas pesquisas e continue suas descobertas.'}</p>
        </div>
        <form onSubmit={submit} className={ui.form}>
          <div className={ui.field}><label htmlFor="email" className={ui.label}>E-mail</label>
            <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className={ui.control} /></div>
          <div className={ui.field}><label htmlFor="password" className={ui.label}>Senha</label>
            <input id="password" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? PASSWORD_MIN : 1} maxLength={PASSWORD_MAX} aria-describedby={signup ? 'password-help' : undefined} className={ui.control} />
            {signup && <p id="password-help" className={ui.hint}>Use pelo menos {PASSWORD_MIN} caracteres.</p>}</div>
          {signup && <div className={ui.field}><label htmlFor="confirmation" className={ui.label}>Repita a senha</label>
            <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required maxLength={PASSWORD_MAX} className={ui.control} /></div>}
          {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
          {message && <p role="status" className={ui.feedback + ' ' + ui.success}>{message}</p>}
          {signup && <p className={ui.hint}>Ao criar a conta, você concorda com os <Link className={ui.alternate} href="/termos" target="_blank">Termos de uso</Link> e a <Link className={ui.alternate} href="/privacidade" target="_blank">Política de privacidade</Link>.</p>}
          <button disabled={pending} className={ui.primary}>{pending ? 'Aguarde…' : signup ? 'Criar conta e continuar' : 'Entrar e continuar'}</button>
        </form>
        <div className={ui.links}>
          <Link className={ui.alternate} href={(signup ? '/login' : '/cadastro') + '?next=' + encodeURIComponent(next)}>{signup ? 'Já tenho conta' : 'Ainda não tenho conta'}</Link>
          {!signup && <button type="button" disabled={pending} onClick={recover} className={ui.secondary}>Esqueci minha senha</button>}
          <button type="button" disabled={pending} onClick={resend} className={ui.secondary}>Reenviar confirmação de e-mail</button>
        </div>
      </div>
      <Link href="/" className={ui.back}>Voltar ao site</Link>
    </div>
  </main>
}
