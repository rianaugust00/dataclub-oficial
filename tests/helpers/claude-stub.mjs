// Substitui src/lib/claude.ts nos testes: nenhuma chamada de rede é feita.
// Cada teste define globalThis.__claudeCall para inspecionar o pedido e devolver a resposta.
export const questionnaireModel = () => 'test-model'
export const analysisModel = () => 'test-model'
export const claudeConfigured = () => true
export const callClaudeJson = async request => globalThis.__claudeCall(request)
