export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

// Regras de uma senha nova, digitada duas vezes. O Supabase ainda aplica as próprias regras de força.
export function newPasswordIssue(password: string, confirmation: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use pelo menos ${PASSWORD_MIN} caracteres na senha.`
  if (password.length > PASSWORD_MAX) return `A senha pode ter no máximo ${PASSWORD_MAX} caracteres.`
  return password === confirmation ? null : 'As senhas não são iguais. Digite a mesma senha nos dois campos.'
}
