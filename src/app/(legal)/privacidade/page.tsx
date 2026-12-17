import Link from 'next/link'

export const metadata = { title: 'Política de privacidade | DataClub' }

// Fonte da verdade do que é coletado: supabase/migrations (tabelas), src/lib/research-analysis.ts (o que vai à IA)
// e docs/RESULTADOS.md. Ao mudar o que o app coleta ou compartilha, atualize este texto.
export default function PrivacyPolicy() {
  return <article>
    <h1>Política de privacidade</h1>
    <p>Vigente a partir de [A PREENCHER: data]. Esta política explica quais dados o DataClub trata, para quê, com quem são compartilhados e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).</p>

    <h2>Quem somos</h2>
    <p>O DataClub é operado por [A PREENCHER: razão social], CNPJ [A PREENCHER], com sede em [A PREENCHER: endereço]. Encarregado pelo tratamento de dados (DPO): [A PREENCHER: nome], pelo e-mail [A PREENCHER: e-mail do encarregado].</p>

    <h2>Dois papéis diferentes</h2>
    <ul>
      <li><strong>Quem cria pesquisas (cliente):</strong> o DataClub é o controlador dos dados da sua conta.</li>
      <li><strong>Quem responde a uma pesquisa (participante):</strong> quem criou a pesquisa decide o que perguntar e o que fazer com as respostas, e é o controlador desses dados. O DataClub atua como operador, guardando e processando as respostas em nome dele. Dúvidas sobre uma pesquisa específica devem ser enviadas primeiro a quem a criou.</li>
    </ul>

    <h2>Dados que tratamos</h2>
    <ul>
      <li><strong>Conta:</strong> e-mail e senha (guardada pelo provedor de autenticação apenas em forma cifrada; o DataClub não tem acesso a ela).</li>
      <li><strong>Pesquisas:</strong> o que o cliente escreve, como objetivo, público, contexto, decisões e perguntas.</li>
      <li><strong>Respostas:</strong> as alternativas escolhidas e os textos que o participante digita, com data e hora do envio. O participante não cria conta. Não pedimos nome, e-mail ou documento, mas um campo de texto livre pode conter o que a pessoa decidir escrever.</li>
      <li><strong>Cupons:</strong> quando a pesquisa oferece recompensa, o código entregue e a data em que foi usado. Quem criou a pesquisa não vê qual cupom corresponde a qual resposta.</li>
      <li><strong>Uso de IA:</strong> tipo de uso, modelo e quantidade de tokens, para aplicar o limite de uso e acompanhar custos.</li>
      <li><strong>Registros técnicos:</strong> os provedores de hospedagem e banco de dados registram dados de acesso, como endereço IP e data e hora, para segurança e funcionamento. Os registros de erro do próprio app não guardam respostas, textos das pesquisas nem e-mails.</li>
    </ul>

    <h2>Para que usamos e com qual base legal</h2>
    <ul>
      <li>Criar e manter sua conta e prestar o serviço contratado (execução de contrato).</li>
      <li>Receber e guardar as respostas das pesquisas em nome de quem as criou (execução de contrato com o cliente).</li>
      <li>Gerar, revisar e analisar pesquisas com inteligência artificial, quando o cliente pede (execução de contrato).</li>
      <li>Prevenir abuso e manter a segurança, por exemplo com limites de envio e de uso de IA (legítimo interesse).</li>
      <li>Cumprir obrigações legais e atender autoridades (obrigação legal).</li>
    </ul>
    <p>Não vendemos dados, não usamos publicidade nem ferramentas de rastreamento de terceiros.</p>

    <h2>Inteligência artificial</h2>
    <p>Quando o cliente pede a entrevista ou pede para gerar, revisar ou analisar uma pesquisa, o texto da pesquisa (objetivo, público, contexto, decisões, respostas da entrevista e perguntas) e os indicadores calculados são enviados à Anthropic, que fornece o modelo de IA Claude. As respostas abertas dos participantes só são enviadas se o cliente ativar essa opção na análise. Nesse caso, removemos automaticamente padrões como e-mails e telefones antes do envio, mas essa filtragem não garante anonimização completa.</p>

    <h2>Com quem compartilhamos</h2>
    <ul>
      <li><strong>Supabase:</strong> banco de dados e autenticação. Região dos servidores: [A PREENCHER].</li>
      <li><strong>Vercel:</strong> hospedagem do site.</li>
      <li><strong>Anthropic:</strong> modelos de IA, nos casos descritos acima.</li>
      <li><strong>[A PREENCHER: provedor de e-mail]:</strong> envio dos e-mails de confirmação de conta.</li>
    </ul>
    <p>Esses fornecedores podem tratar dados fora do Brasil. Nesses casos, a transferência internacional segue o artigo 33 da LGPD, com base em [A PREENCHER: cláusulas contratuais padrão ou outro mecanismo aplicável].</p>

    <h2>Cookies e armazenamento no navegador</h2>
    <p>Usamos apenas cookies necessários para manter você conectado. O navegador também guarda rascunhos de pesquisas e um identificador de envio, para não perder o que você escreveu e não registrar a mesma resposta duas vezes. Não usamos cookies de publicidade ou de análise de navegação.</p>

    <h2>Por quanto tempo guardamos</h2>
    <ul>
      <li>Pesquisas e respostas ficam guardadas até o cliente excluí-las ou excluir a conta.</li>
      <li>Ao excluir uma pesquisa, as respostas e a análise dela são apagadas juntas.</li>
      <li>Ao excluir a conta, todas as pesquisas, respostas, análises e registros de uso de IA são apagados na hora.</li>
      <li>Cópias de segurança dos provedores podem manter dados por até [A PREENCHER: prazo] antes de serem descartadas.</li>
    </ul>

    <h2>Seus direitos</h2>
    <p>Pela LGPD, você pode pedir confirmação de que tratamos seus dados, acesso, correção, anonimização, portabilidade, eliminação e informações sobre compartilhamento, além de revogar consentimentos. Quem tem conta pode excluí-la a qualquer momento em <Link href="/pesquisas/conta" className="font-bold text-brand">Minha conta</Link>. Para os demais pedidos, escreva para [A PREENCHER: e-mail do encarregado]. Participantes de uma pesquisa devem procurar primeiro quem a criou. Se não conseguirem, podem nos escrever e encaminharemos o pedido. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

    <h2>Segurança</h2>
    <p>O acesso aos dados é restrito por regras no próprio banco: cada cliente vê apenas as próprias pesquisas e respostas, e quem responde só consegue enviar respostas. A conexão é sempre cifrada (HTTPS). Nenhum sistema é totalmente imune a incidentes. Se houver um incidente com risco relevante, avisaremos os afetados e a ANPD, como determina a LGPD.</p>

    <h2>Mudanças nesta política</h2>
    <p>Quando esta política mudar de forma relevante, avisaremos na plataforma ou por e-mail antes de a mudança valer.</p>
  </article>
}
