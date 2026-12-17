// O .env.local costuma nascer como cópia do .env.example. Sem os valores reais, login e cadastro falham
// com um erro de rede que não explica nada.
export function supabaseConfigured(url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY): boolean {
  return !!url && !!key && !url.includes('seu-projeto') && !key.endsWith('...')
}

export const SUPABASE_MISSING = 'O Supabase não está configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.local e reinicie o servidor.'
