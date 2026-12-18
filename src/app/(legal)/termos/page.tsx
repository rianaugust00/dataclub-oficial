import Link from 'next/link'

export const metadata = { title: 'Termos de uso | DataClub' }

export default function TermsOfUse() {
  return <article>
    <h1>Termos de uso</h1>
    <p>Vigentes a partir de [A PREENCHER: data]. Estes termos regem o uso do DataClub, serviço operado por [A PREENCHER: razão social], CNPJ [A PREENCHER]. Ao criar uma conta, você concorda com eles e com a <Link href="/privacidade" className="font-bold text-brand">Política de privacidade</Link>.</p>

    <h2>O serviço</h2>
    <p>O DataClub permite criar questionários com ajuda de inteligência artificial, publicar um link para coletar respostas e ver indicadores e análises desses resultados.</p>

    <h2>Sua conta</h2>
    <ul>
      <li>Você precisa ter pelo menos 18 anos ou estar representado por quem tenha capacidade legal.</li>
      <li>Use um e-mail válido e mantenha sua senha em sigilo. As ações feitas com a sua conta são de sua responsabilidade.</li>
      <li>Você pode excluir sua conta a qualquer momento em <Link href="/pesquisas/conta" className="font-bold text-brand">Minha conta</Link>. A exclusão apaga todas as suas pesquisas e respostas e não pode ser desfeita.</li>
    </ul>

    <h2>Suas pesquisas e os dados dos participantes</h2>
    <ul>
      <li>O conteúdo das pesquisas e as respostas recebidas pertencem a você.</li>
      <li>Você é o controlador dos dados dos participantes: decide o que perguntar e como usar as respostas. Cabe a você informar os participantes sobre a finalidade da pesquisa e ter base legal para tratar os dados que pedir.</li>
      <li>Não peça dados sensíveis (saúde, religião, origem racial, opinião política, dados biométricos etc.) nem dados de crianças e adolescentes sem base legal adequada.</li>
      <li>Se oferecer recompensa, é você quem a concede e deve honrá-la nas condições anunciadas. O DataClub apenas gera e valida os códigos.</li>
      <li>Você nos autoriza a guardar e processar esse conteúdo apenas para prestar o serviço, inclusive com os fornecedores descritos na Política de privacidade.</li>
    </ul>

    <h2>Uso proibido</h2>
    <p>Não é permitido usar o DataClub para:</p>
    <ul>
      <li>coletar senhas, dados de cartão, documentos ou credenciais, ou se passar por outra pessoa ou empresa (phishing);</li>
      <li>enviar conteúdo ilegal, discriminatório, difamatório ou que viole direitos de terceiros;</li>
      <li>enviar respostas automatizadas em massa, burlar os limites de uso ou atacar a plataforma.</li>
    </ul>
    <p>Podemos suspender pesquisas ou contas que violem estes termos, com aviso sempre que possível.</p>

    <h2>Inteligência artificial</h2>
    <p>Questionários, revisões e análises gerados por IA são sugestões. Podem conter erros ou interpretações incompletas, e amostras pequenas não representam toda a população. Revise o conteúdo antes de publicar e antes de tomar decisões com base nos resultados.</p>

    <h2>Disponibilidade e limites</h2>
    <p>Trabalhamos para manter o serviço disponível, mas pode haver interrupções para manutenção ou por falhas de fornecedores. Há limites de uso, por exemplo de usos de IA por hora e de respostas por pesquisa, para proteger a plataforma.</p>

    <h2>Preços</h2>
    <p>[A PREENCHER: condições de cobrança, quando o desbloqueio de resultados for pago, incluindo forma de pagamento, reembolso e direito de arrependimento previsto no Código de Defesa do Consumidor.]</p>

    <h2>Responsabilidade</h2>
    <p>[A PREENCHER com revisão jurídica: limites de responsabilidade aplicáveis, respeitando o Código de Defesa do Consumidor quando o cliente for consumidor.]</p>

    <h2>Mudanças e foro</h2>
    <p>Avisaremos mudanças relevantes nestes termos antes de elas valerem. Fica eleito o foro de [A PREENCHER: comarca], sem prejuízo do foro do domicílio do consumidor. Contato: [A PREENCHER: e-mail].</p>
  </article>
}
