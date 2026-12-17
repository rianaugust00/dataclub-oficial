"use client";
import { useEffect, useState } from 'react'
import ui from './forms.module.css'

export type ProgressStep = { from: number; text: string }
export type ProgressPlan = { steps: ProgressStep[]; typical: string }

// Tempos medidos com o modelo padrão (claude-opus-5-5). Os textos acompanham o tempo decorrido:
// são uma estimativa do que está acontecendo, não um progresso real. Por isso não há barra com porcentagem.
export const GENERATION_PROGRESS: ProgressPlan = {
  typical: 'Costuma levar de 10 a 20 segundos.',
  steps: [
    { from: 0, text: 'Lendo seu objetivo e o público…' },
    { from: 4, text: 'Escrevendo as perguntas…' },
    { from: 11, text: 'Conferindo a ordem e as alternativas…' },
    { from: 22, text: 'Quase lá, finalizando o questionário…' },
  ],
}
export const INTERVIEW_PROGRESS: ProgressPlan = {
  typical: 'Costuma levar alguns segundos.',
  steps: [
    { from: 0, text: 'Lendo o que você contou…' },
    { from: 4, text: 'Escolhendo o que perguntar…' },
    { from: 15, text: 'Quase lá…' },
  ],
}
export const REVIEW_PROGRESS: ProgressPlan = {
  typical: 'Costuma levar de 20 a 40 segundos.',
  steps: [
    { from: 0, text: 'Lendo as perguntas e o objetivo…' },
    { from: 8, text: 'Procurando problemas e lacunas…' },
    { from: 18, text: 'Escrevendo as sugestões de redação…' },
    { from: 35, text: 'Quase lá, organizando a revisão…' },
  ],
}
export const ANALYSIS_PROGRESS: ProgressPlan = {
  typical: 'Costuma levar de 40 a 60 segundos e pode demorar mais com muitas respostas.',
  steps: [
    { from: 0, text: 'Lendo os indicadores…' },
    { from: 8, text: 'Cruzando as respostas com o seu objetivo…' },
    { from: 25, text: 'Escrevendo achados e sugestões…' },
    { from: 45, text: 'Conferindo as evidências…' },
    { from: 70, text: 'Quase lá, finalizando a análise…' },
  ],
}

// `since` permite retomar a contagem quando a espera começou antes desta tela abrir (ex.: análise em andamento).
export default function AiProgress({ plan, since }: { plan: ProgressPlan; since?: number }) {
  const [start] = useState(() => (since && since <= Date.now() ? since : Date.now()))
  const [seconds, setSeconds] = useState(() => Math.floor((Date.now() - start) / 1000))
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [start])
  const step = [...plan.steps].reverse().find(item => seconds >= item.from) ?? plan.steps[0]
  return <div className={ui.progress}>
    <span className={ui.progressBar} aria-hidden="true" />
    {/* Só o texto da etapa é anunciado; o contador muda a cada segundo e ficaria cansativo para leitores de tela. */}
    <p role="status" className={ui.progressStep}>{step.text}</p>
    <p className={ui.hint}><span aria-hidden="true">{seconds} s · </span>{plan.typical}</p>
  </div>
}
