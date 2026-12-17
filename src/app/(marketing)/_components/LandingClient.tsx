"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuCheck, LuLink, LuLockKeyhole, LuMenu, LuMessageCircle, LuPlus, LuQrCode, LuSparkles, LuX } from "react-icons/lu";
import { saveLocalDraft, draftSaveError } from "@/lib/research-draft";
import s from "./landing.module.css";

type Question = { kind: "scale" | "choice"; text: string; options?: string[] };
type ResearchType = { name: string; title: string; subject: string; desc: string; example: string; questions: [Question, Question] };

const researchTypes: ResearchType[] = [
  { name: "Satisfação", title: "Satisfação", subject: "seus clientes", desc: "Como clientes avaliam atendimento, produto ou serviço.", example: "Quero saber por que meus clientes não voltam depois da primeira compra.",
    questions: [{ kind: "scale", text: "De 1 a 5, como você avalia sua experiência conosco?" }, { kind: "choice", text: "O que mais pesou na sua avaliação?", options: ["Atendimento", "Preço", "Qualidade", "Prazo"] }] },
  { name: "Mercado", title: "Mercado", subject: "seu mercado", desc: "Tendências, oportunidades e o que influencia a compra.", example: "Quero entender se há demanda para abrir uma segunda loja no bairro.",
    questions: [{ kind: "choice", text: "Com que frequência você compra este tipo de produto?", options: ["Toda semana", "Todo mês", "Raramente"] }, { kind: "scale", text: "De 1 a 5, quanto o preço influencia sua escolha?" }] },
  { name: "Clientes", title: "Perfil de clientes", subject: "quem compra de você", desc: "Perfil, hábitos e necessidades de quem compra de você.", example: "Quero conhecer melhor o perfil de quem compra pelo nosso site.",
    questions: [{ kind: "choice", text: "Como você conheceu nossa empresa?", options: ["Indicação", "Redes sociais", "Busca", "Loja física"] }, { kind: "scale", text: "De 1 a 5, qual a chance de você comprar de novo?" }] },
  { name: "Produto", title: "Produto", subject: "seu produto", desc: "Valide ideias e descubra o que melhorar na experiência.", example: "Quero saber quais melhorias os usuários mais esperam do aplicativo.",
    questions: [{ kind: "scale", text: "De 1 a 5, o produto resolve o que você precisava?" }, { kind: "choice", text: "O que você mais valoriza no produto?", options: ["Facilidade", "Desempenho", "Design", "Suporte"] }] },
  { name: "Evento", title: "Evento", subject: "seu evento", desc: "Ouça participantes e melhore a próxima edição.", example: "Quero saber o que os participantes acharam da feira deste ano.",
    questions: [{ kind: "scale", text: "De 1 a 5, como você avalia o evento?" }, { kind: "choice", text: "O que tornaria a próxima edição melhor?", options: ["Programação", "Local", "Horário", "Networking"] }] },
  { name: "Marca", title: "Marca", subject: "sua marca", desc: "Como sua marca é lembrada e percebida pelo público.", example: "Quero descobrir como o público da cidade enxerga a nossa marca.",
    questions: [{ kind: "choice", text: "Qual palavra melhor descreve nossa marca?", options: ["Confiável", "Moderna", "Acessível", "Tradicional"] }, { kind: "scale", text: "De 1 a 5, quanto você recomendaria a marca?" }] },
  { name: "Colaboradores", title: "Colaboradores", subject: "sua equipe", desc: "A experiência da equipe e onde melhorar o dia a dia.", example: "Quero entender o que deixaria nossa equipe mais satisfeita no trabalho.",
    questions: [{ kind: "scale", text: "De 1 a 5, como você avalia o clima da equipe?" }, { kind: "choice", text: "O que mais ajudaria no seu dia a dia?", options: ["Ferramentas", "Comunicação", "Reconhecimento", "Treinamento"] }] },
  { name: "Personalizada", title: "Personalizada", subject: "o seu negócio", desc: "Comece pelo seu objetivo e construa do seu jeito.", example: "Quero saber se meus clientes pagariam por um serviço de entrega.",
    questions: [{ kind: "scale", text: "De 1 a 5, quanto isso é importante para você?" }, { kind: "choice", text: "O que mais influencia sua decisão?", options: ["Preço", "Qualidade", "Conveniência", "Atendimento"] }] },
];

const stages = [
  { title: "Diga o que quer descobrir", desc: "Escolha o tipo de pesquisa e escreva seu objetivo com as suas palavras." },
  { title: "Receba o questionário", desc: "A IA propõe as perguntas. Você edita, reordena e revisa tudo antes de publicar." },
  { title: "Compartilhe e acompanhe", desc: "Divulgue por link, QR Code ou WhatsApp e veja as respostas chegando." },
  { title: "Entenda os resultados", desc: "Gráficos, indicadores e uma análise por IA mostram o próximo passo." },
];

const reviewChecks = ["Perguntas que induzem a resposta", "Perguntas longas ou confusas", "Alternativas incompletas", "Perguntas repetidas", "Questionários extensos demais"];

const faqs = [
  ["Preciso saber estatística para usar a DataClub?", "Não. A plataforma orienta cada etapa: do objetivo às perguntas, da coleta à leitura dos resultados."],
  ["Posso editar as perguntas criadas pela IA?", "Sim. Você pode alterar, excluir, duplicar ou reorganizar todas as perguntas antes de publicar."],
  ["Como compartilho minha pesquisa?", "Ao publicar, você recebe um link e um QR Code para divulgar em qualquer canal, inclusive pelo WhatsApp. Quem responde não precisa criar conta."],
  ["Posso oferecer recompensa para quem responder?", "Sim. É possível configurar cupons, descontos ou vouchers para incentivar a participação."],
  ["Quando recebo os resultados?", "Você acompanha as respostas durante a coleta. A análise completa fica disponível após o encerramento da pesquisa."],
];

const navItems = [["como-funciona", "Como funciona"], ["tipos", "Pesquisas"], ["resultados", "Resultados"], ["precos", "Preços"], ["faq", "Dúvidas"]];

function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.animate(
        [{ opacity: 0.3, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }],
        { duration: 720, delay, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
      );
      observer.disconnect();
    }, { threshold: 0.15 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);
  return <div ref={ref} className={className}>{children}</div>;
}

function Logo() {
  return <a href="#topo" className={s.logo} aria-label="DataClub, início">
    <Image src="/logo-dataclub.png" alt="" width={32} height={32} priority />
    <span>DataClub</span>
  </a>;
}

export default function LandingClient() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [type, setType] = useState(researchTypes[0].name);
  const [objective, setObjective] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const objectiveRef = useRef<HTMLTextAreaElement>(null);

  const current = researchTypes.find(item => item.name === type) ?? researchTypes[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem("dataclub-research-draft") || "null");
      if (draft && typeof draft.objective === "string" && researchTypes.some(item => item.name === draft.type)) {
        setType(draft.type);
        setObjective(draft.objective);
      }
    } catch { /* Sem armazenamento disponível, o formulário começa vazio. */ }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  function startResearch(selected?: string) {
    if (selected) setType(selected);
    setMenuOpen(false);
    const smooth = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
    formRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center" });
    objectiveRef.current?.focus({ preventScroll: true });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!objective.trim()) {
      setError("Escreva o que você quer descobrir para continuar.");
      objectiveRef.current?.focus();
      return;
    }
    try {
      saveLocalDraft({ type, objective }, window.localStorage);
    } catch (cause) {
      setError(draftSaveError(cause));
      return;
    }
    setSaving(true);
    setError("");
    try {
      window.location.assign("/pesquisas/continuar");
    } catch {
      setSaving(false);
      setError("Seu rascunho foi salvo, mas não foi possível abrir a próxima etapa. Acesse /pesquisas/continuar neste navegador.");
    }
  }

  return <div className={s.root} id="topo">
    <a href="#conteudo" className={s.skip}>Pular para o conteúdo</a>

    <header className={s.header} data-scrolled={scrolled || menuOpen}>
      <nav className={s.nav} aria-label="Navegação principal">
        <Logo />
        <button type="button" className={s.menuButton} onClick={() => setMenuOpen(open => !open)} aria-expanded={menuOpen} aria-controls="menu-principal" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}>
          {menuOpen ? <LuX size={22} /> : <LuMenu size={22} />}
        </button>
        <div id="menu-principal" className={s.menu} data-open={menuOpen}>
          <ul className={s.navLinks}>
            {navItems.map(([id, label]) => <li key={id}><a href={`#${id}`} onClick={() => setMenuOpen(false)}>{label}</a></li>)}
          </ul>
          <div className={s.navActions}>
            <Link href="/login" className={s.navLogin}>Entrar</Link>
            <button type="button" className={s.btnSmall} onClick={() => startResearch()}>Criar pesquisa</button>
          </div>
        </div>
      </nav>
    </header>

    <main id="conteudo">
      {/* ── Hero: a primeira ação da página é escrever o objetivo ───────── */}
      <section className={s.hero} aria-labelledby="hero-title">
        <div className={s.heroCopy}>
          <h1 id="hero-title" className={s.heroTitle}>
            O que você quer descobrir sobre <mark key={current.subject} className={s.mark}>{current.subject}</mark>?
          </h1>
          <p className={s.heroLead}>Escreva seu objetivo. A IA da DataClub monta o questionário, você publica um link e recebe as respostas organizadas em resultados claros.</p>

          <form ref={formRef} className={s.startForm} onSubmit={submit} noValidate>
            <fieldset className={s.types}>
              <legend>Tipo de pesquisa</legend>
              <div className={s.chips}>
                {researchTypes.map(item => <label key={item.name} className={s.chip}>
                  <input type="radio" name="research-type" value={item.name} checked={type === item.name} onChange={() => { setType(item.name); setError(""); }} />
                  <span>{item.name}</span>
                </label>)}
              </div>
            </fieldset>
            <label htmlFor="research-objective" className={s.fieldLabel}>Seu objetivo</label>
            <textarea
              id="research-objective"
              ref={objectiveRef}
              className={s.textarea}
              rows={3}
              maxLength={2000}
              placeholder={`Ex.: ${current.example}`}
              value={objective}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby="objective-help"
              onChange={event => { setObjective(event.target.value); setError(""); }}
            />
            <div className={s.formFoot}>
              <p id="objective-help" className={s.help}>Na próxima etapa você cria sua conta. O rascunho fica salvo neste navegador.</p>
              <button type="submit" className={s.btn} disabled={saving}>
                {saving ? "Abrindo…" : "Criar minha pesquisa"}<LuArrowRight aria-hidden="true" />
              </button>
            </div>
            <p role="alert" className={s.error}>{error}</p>
          </form>
        </div>

        <figure className={s.heroVisual} aria-label="Prévia ilustrativa de um questionário gerado pela IA">
          <div className={s.sheet}>
            <div className={s.sheetHead}>
              <span className={s.sheetTag}><LuSparkles aria-hidden="true" /> Rascunho da IA</span>
              <span className={s.sheetMeta}>Pesquisa de {current.title.toLowerCase()}</span>
            </div>
            <p className={s.sheetObjective} data-empty={!objective.trim()}>
              {objective.trim() || current.example}
            </p>
            <ol className={s.questions} key={type}>
              {current.questions.map((question, i) => <li key={question.text} className={s.question} style={{ animationDelay: `${120 + i * 140}ms` }}>
                <p>{question.text}</p>
                {question.kind === "scale"
                  ? <div className={s.scale} aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <span key={n} data-on={n === 4}>{n}</span>)}</div>
                  : <div className={s.options} aria-hidden="true">{question.options?.map((option, j) => <span key={option} data-on={j === 0}>{option}</span>)}</div>}
              </li>)}
              <li className={s.question} style={{ animationDelay: "400ms" }}>
                <p>Quer contar mais alguma coisa?</p>
                <div className={s.openAnswer} aria-hidden="true" />
              </li>
            </ol>
            <div className={s.sheetFoot}><span>3 perguntas · cerca de 2 minutos</span><span>Prévia ilustrativa</span></div>
          </div>
        </figure>
      </section>

      {/* ── Como funciona: sequência real de quatro etapas ─────────────── */}
      <section id="como-funciona" className={s.section} aria-labelledby="como-title">
        <div className={s.sectionHead}>
          <h2 id="como-title" className={s.h2}>Da dúvida à decisão, em quatro passos.</h2>
          <p className={s.lead}>Você não precisa ser especialista em pesquisa. A DataClub conduz cada etapa e deixa você no controle do que importa.</p>
        </div>
        <ol className={s.stages}>
          {stages.map((stage, i) => <li key={stage.title}>
            <Reveal delay={i * 90} className={s.stage}>
              <span className={s.stageNum} aria-hidden="true">{i + 1}</span>
              <h3 className={s.h3}>{stage.title}</h3>
              <p>{stage.desc}</p>
            </Reveal>
          </li>)}
        </ol>
        <div className={s.channels} aria-label="Canais de divulgação">
          <span><LuLink aria-hidden="true" /> Link público</span>
          <span><LuQrCode aria-hidden="true" /> QR Code</span>
          <span><LuMessageCircle aria-hidden="true" /> WhatsApp</span>
          <span>Quem responde não precisa criar conta</span>
        </div>
      </section>

      {/* ── Revisão por IA: o momento "caneta vermelha" ─────────────────── */}
      <section id="recursos" className={s.review} aria-labelledby="review-title">
        <div className={s.reviewInner}>
          <div className={s.reviewCopy}>
            <h2 id="review-title" className={s.h2}>Uma IA que revisa as suas perguntas, não só escreve.</h2>
            <p className={s.lead}>Perguntas mal formuladas produzem respostas inúteis. A DataClub aponta o problema e sugere uma versão melhor antes de você publicar.</p>
            <ul className={s.checks}>
              {reviewChecks.map(text => <li key={text}><LuCheck aria-hidden="true" />{text}</li>)}
            </ul>
          </div>
          <Reveal className={s.reviewDemo}>
            <p className={s.reviewLabel}>Sua pergunta</p>
            <p className={s.biased}><del>“Você acha nosso atendimento excelente?”</del></p>
            <p className={s.reviewNote}>Esta pergunta sugere a resposta positiva e pode inflar o resultado.</p>
            <p className={s.reviewLabel}><LuSparkles aria-hidden="true" /> Sugestão da IA</p>
            <p className={s.fixed}><mark className={s.mark}>“Como você avalia nosso atendimento?”</mark></p>
            <div className={s.scale} aria-hidden="true">{["Muito ruim", "Ruim", "Regular", "Bom", "Muito bom"].map(label => <span key={label}>{label}</span>)}</div>
          </Reveal>
        </div>
      </section>

      {/* ── Tipos de pesquisa: índice tipográfico em vez de grade de cards ─ */}
      <section id="tipos" className={s.section} aria-labelledby="tipos-title">
        <div className={s.sectionHead}>
          <h2 id="tipos-title" className={s.h2}>Uma pesquisa para cada pergunta do seu negócio.</h2>
          <p className={s.lead}>Escolha um ponto de partida. A IA adapta as perguntas ao seu objetivo, e tudo continua editável.</p>
        </div>
        <ul className={s.typeIndex}>
          {researchTypes.map(item => <li key={item.name}>
            <button type="button" className={s.typeRow} onClick={() => startResearch(item.name)}>
              <span className={s.typeName}>{item.title}</span>
              <span className={s.typeDesc}>{item.desc}</span>
              <span className={s.typeGo}>Começar<LuArrowRight aria-hidden="true" /></span>
            </button>
          </li>)}
        </ul>
      </section>

      {/* ── Resultados: o painel de exemplo é a prova ───────────────────── */}
      <section id="resultados" className={`${s.section} ${s.results}`} aria-labelledby="resultados-title">
        <div className={s.sectionHead}>
          <h2 id="resultados-title" className={s.h2}>Você coleta respostas. A DataClub encontra o que importa.</h2>
          <p className={s.lead}>Totais, percentuais e médias são calculados sobre todas as respostas. A IA lê os números e indica o que merece atenção.</p>
        </div>
        <Reveal className={s.dashboard}>
          <div className={s.dashHead}>
            <div><p className={s.dashKicker}>Pesquisa de satisfação</p><h3 className={s.h3}>Café Aurora · Clientes da loja</h3></div>
            <span className={s.badge}>Dados ilustrativos · 326 respostas</span>
          </div>
          <div className={s.dashBody}>
            <div className={s.dashBlock}>
              <h4>Satisfação geral</h4>
              <div className={s.stack} role="img" aria-label="72% satisfeitos, 18% neutros, 10% insatisfeitos">
                <span style={{ flexBasis: "72%" }} /><span style={{ flexBasis: "18%" }} /><span style={{ flexBasis: "10%" }} />
              </div>
              <dl className={s.legend}>
                <div><dt>Satisfeitos</dt><dd>72%</dd></div>
                <div><dt>Neutros</dt><dd>18%</dd></div>
                <div><dt>Insatisfeitos</dt><dd>10%</dd></div>
              </dl>
              <h4>Principal fator de decisão</h4>
              {[["Preço", 41], ["Atendimento", 27], ["Qualidade", 22], ["Localização", 10]].map(([label, value]) => <div key={label} className={s.barRow} data-top={label === "Preço"}>
                <span>{label}</span>
                <span className={s.barTrack}><span style={{ width: `${value}%` }} /></span>
                <strong>{value}%</strong>
              </div>)}
            </div>
            <div className={s.insight}>
              <p className={s.insightLabel}><LuSparkles aria-hidden="true" /> Análise da IA</p>
              <p className={s.insightText}>Clientes de 18 a 29 anos são <mark className={s.mark}>mais sensíveis a preço</mark>; acima de 40 anos, atendimento e qualidade pesam mais.</p>
              <p className={s.insightAction}><strong>Hipótese de ação:</strong> testar uma promoção para o público jovem; 28% dizem que comprariam com mais frequência.</p>
              <p className={s.insightNote}>Amostra exploratória. Revise a análise antes de decidir.</p>
            </div>
          </div>
        </Reveal>
        <ul className={s.inlineList}>
          {["Indicadores calculados sem IA", "Análise com evidências", "Respostas abertas opcionais", "Dashboard e relatório"].map(text => <li key={text}><LuCheck aria-hidden="true" />{text}</li>)}
        </ul>
      </section>

      {/* ── Recompensas ───────────────────────────────────────────────── */}
      <section className={`${s.section} ${s.reward}`} aria-labelledby="reward-title">
        <div>
          <h2 id="reward-title" className={s.h2}>Uma resposta, um benefício.</h2>
          <p className={s.lead}>Configure cupons, descontos ou vouchers para incentivar a participação. Depois de responder, a pessoa recebe um código que pode ser validado na plataforma.</p>
          <p className={s.help}>Recurso opcional.</p>
        </div>
        <Reveal className={s.ticket}>
          <p className={s.ticketBrand}>Café Aurora agradece</p>
          <p className={s.ticketValue}>10% de desconto</p>
          <p className={s.ticketCode}>DC-A81X93</p>
          <p className={s.ticketStatus}><LuCheck aria-hidden="true" /> Disponível</p>
        </Reveal>
      </section>

      {/* ── Preços ────────────────────────────────────────────────────── */}
      <section id="precos" className={s.section} aria-labelledby="precos-title">
        <div className={s.sectionHead}>
          <h2 id="precos-title" className={s.h2}>Crie e colete primeiro. Desbloqueie a análise quando precisar.</h2>
          <p className={s.lead}>Ao encerrar a pesquisa, você vê uma prévia dos resultados e decide se quer ir além.</p>
        </div>
        <div className={s.plans}>
          <div className={s.plan}>
            <h3 className={s.h3}>Prévia</h3>
            <p className={s.planPrice}>Gratuita</p>
            <ul className={s.planList}>
              {["Criação do questionário com IA", "Link público e QR Code", "Acompanhamento das respostas", "Visão geral dos resultados"].map(text => <li key={text}><LuCheck aria-hidden="true" />{text}</li>)}
            </ul>
            <button type="button" className={s.btnGhost} onClick={() => startResearch()}>Começar agora<LuArrowRight aria-hidden="true" /></button>
          </div>
          <div className={`${s.plan} ${s.planFull}`}>
            <h3 className={s.h3}>Análise completa</h3>
            <p className={s.planPrice}>Sob consulta</p>
            <ul className={s.planList}>
              {["Dashboard completo com filtros", "Relatório para compartilhar", "Análise e hipóteses da IA", "Exportação de resultados"].map(text => <li key={text}><LuLockKeyhole aria-hidden="true" />{text}</li>)}
            </ul>
            <a href="mailto:contato@dataclub.com.br" className={s.btnOnDark}>Falar com a DataClub<LuArrowRight aria-hidden="true" /></a>
            <p className={s.planNote}>Condições e valores são apresentados antes da contratação.</p>
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────── */}
      <section id="faq" className={`${s.section} ${s.faq}`} aria-labelledby="faq-title">
        <h2 id="faq-title" className={s.h2}>Perguntas frequentes</h2>
        <div>
          {faqs.map(([question, answer]) => <details key={question} className={s.faqItem}>
            <summary>{question}<LuPlus aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>

      {/* ── CTA final ─────────────────────────────────────────────────── */}
      <section className={s.final} aria-labelledby="final-title">
        <h2 id="final-title" className={s.finalTitle}>Toda boa decisão começa com uma boa pergunta.</h2>
        <p className={s.finalLead}>Transforme uma dúvida em pesquisa, e a pesquisa em decisões melhores.</p>
        <div className={s.finalActions}>
          <button type="button" className={s.btnLight} onClick={() => startResearch()}>Criar minha pesquisa<LuArrowRight aria-hidden="true" /></button>
          <a href="mailto:contato@dataclub.com.br" className={s.linkLight}>Falar com a DataClub</a>
        </div>
      </section>
    </main>

    <footer className={s.footer}>
      <Logo />
      <ul className={s.footerLinks}>
        {navItems.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
        <li><Link href="/login">Entrar</Link></li>
        <li><a href="mailto:contato@dataclub.com.br">Contato</a></li>
        <li><Link href="/privacidade">Privacidade</Link></li>
        <li><Link href="/termos">Termos de uso</Link></li>
      </ul>
      <p className={s.copy}>© {new Date().getFullYear()} DataClub. Dados que viram decisões.</p>
    </footer>
  </div>;
}
