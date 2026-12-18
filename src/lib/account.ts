// Frase que a pessoa digita para confirmar a exclusão da conta. A função do banco confere a mesma frase.
export const ACCOUNT_DELETION_PHRASE = 'excluir minha conta'

export function matchesDeletionPhrase(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLocaleLowerCase('pt-BR') === ACCOUNT_DELETION_PHRASE
}
