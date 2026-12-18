// Only application-owned destinations are accepted after authentication.
export function safeAuthNext(value: unknown): string {
  return value === '/pesquisas/continuar' || value === '/pesquisas/nova' || value === '/pesquisas/conta' || value === '/pesquisas/cupons' || value === '/redefinir-senha' ? value : '/pesquisas'
}
