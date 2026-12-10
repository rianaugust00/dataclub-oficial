export const dashboardData = {
  cards: {
    totalRespondentes: 4872,
    cidadesRepresentadas: 3,
    mediaSatisfacao: 7.5,
    percentualRetorno: 82,
    primeiraVez: 34,
  },
  origem: [
    { cidade: 'Santa Helena', participantes: 1845 },
    { cidade: 'Missal', participantes: 1623 },
    { cidade: 'Medianeira', participantes: 1404 },
    { cidade: 'Outros', participantes: 487 },
  ],
  participacaoAnterior: [
    { situacao: 'Já participou', quantidade: 3215 },
    { situacao: 'Primeira vez', quantidade: 1657 },
  ],
  faixaEtaria: [
    { faixa: 'Até 17 anos', quantidade: 312 },
    { faixa: '18 a 24 anos', quantidade: 1458 },
    { faixa: '25 a 34 anos', quantidade: 1247 },
    { faixa: '35 a 44 anos', quantidade: 834 },
    { faixa: '45 a 59 anos', quantidade: 621 },
    { faixa: '60+', quantidade: 400 },
  ],
  canaisDescoberta: [
    { canal: 'Instagram', quantidade: 2100 },
    { canal: 'Facebook', quantidade: 980 },
    { canal: 'Rádio', quantidade: 650 },
    { canal: 'Amigos/Família', quantidade: 724 },
    { canal: 'Outros', quantidade: 418 },
  ],
  satisfacaoGeral: [
    { criterio: 'Organização', media: 4.7 },
    { criterio: 'Limpeza', media: 4.4 },
    { criterio: 'Segurança', media: 4.8 },
    { criterio: 'Estrutura', media: 4.5 },
  ],
  restauranteOficial: {
    consumo: [
      { resposta: 'Sim', quantidade: 2890 },
      { resposta: 'Não', quantidade: 1982 },
    ],
    notas: [
      { nota: 1, quantidade: 89 },
      { nota: 2, quantidade: 156 },
      { nota: 3, quantidade: 412 },
      { nota: 4, quantidade: 1089 },
      { nota: 5, quantidade: 1144 },
    ],
  },
  impactoEconomico: [
    { faixa: 'Até R$50', quantidade: 876 },
    { faixa: 'R$51–100', quantidade: 1543 },
    { faixa: 'R$101–200', quantidade: 1208 },
    { faixa: 'Acima de R$200', quantidade: 1245 },
  ],
  comercioLocal: [
    { estabelecimento: 'Mercado Sangaletti', citacoes: 892 },
    { estabelecimento: 'Lar Supermercados', citacoes: 654 },
    { estabelecimento: 'Caponera', citacoes: 431 },
  ],
  retornoEvento: [
    { resposta: 'Sim', quantidade: 3560 },
    { resposta: 'Talvez', quantidade: 891 },
    { resposta: 'Não', quantidade: 421 },
  ],
  cruzamentoRetorno: [
    { participouAntes: 'Sim', pretendeVoltar: 'Sim', quantidade: 2840 },
    { participouAntes: 'Sim', pretendeVoltar: 'Não', quantidade: 375 },
    { participouAntes: 'Não', pretendeVoltar: 'Sim', quantidade: 720 },
    { participouAntes: 'Não', pretendeVoltar: 'Não', quantidade: 46 },
  ],
  recomendacao: [
    { nota: 0, quantidade: 12 },
    { nota: 1, quantidade: 8 },
    { nota: 2, quantidade: 15 },
    { nota: 3, quantidade: 28 },
    { nota: 4, quantidade: 45 },
    { nota: 5, quantidade: 89 },
    { nota: 6, quantidade: 156 },
    { nota: 7, quantidade: 423 },
    { nota: 8, quantidade: 987 },
    { nota: 9, quantidade: 1567 },
    { nota: 10, quantidade: 1542 },
  ],
}

// NPS derivado da distribuição de notas (0–10): NPS = (promotores − detratores) / total × 100
export const nps: number = (() => {
  const rec = dashboardData.recomendacao
  const total = rec.reduce((s, r) => s + r.quantidade, 0)
  const promotores = rec.filter((r) => r.nota >= 9).reduce((s, r) => s + r.quantidade, 0)
  const detratores = rec.filter((r) => r.nota <= 6).reduce((s, r) => s + r.quantidade, 0)
  return total > 0 ? ((promotores - detratores) / total) * 100 : 0
})()
