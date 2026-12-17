"use client";
import { useMemo, useState } from 'react'
import { defaultInvite, qrMatrix, qrPath, whatsappUrl } from '@/lib/share'
import type { Question } from '@/lib/questionnaire'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

const PNG_SIZE = 1024

export default function ShareOptions({ url, questions, opensAt, reward }: { url: string; questions: Pick<Question, 'type'>[]; opensAt?: string; reward?: string }) {
  const [message, setMessage] = useState(() => defaultInvite({ questions, opensAt, reward }))
  const [error, setError] = useState('')
  const matrix = useMemo(() => qrMatrix(url), [url])

  function download() {
    // Módulos com número inteiro de pixels, para a imagem impressa não sair borrada.
    const scale = Math.floor(PNG_SIZE / matrix.length)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = scale * matrix.length
    const context = canvas.getContext('2d')
    if (!context) { setError('Não foi possível gerar a imagem neste navegador.'); return }
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#000'
    matrix.forEach((row, y) => row.forEach((dark, x) => { if (dark) context.fillRect(x * scale, y * scale, scale, scale) }))
    canvas.toBlob(blob => {
      if (!blob) { setError('Não foi possível gerar a imagem neste navegador.'); return }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'qrcode-pesquisa.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      setError('')
    }, 'image/png')
  }

  return <div className={css.shareGrid}>
    <div className={css.shareBlock}>
      <label htmlFor="invite-message" className={ui.label}>Mensagem para o WhatsApp</label>
      <textarea id="invite-message" className={ui.control} rows={6} maxLength={1000} value={message} onChange={event => setMessage(event.target.value)} />
      <p className={ui.hint}>O link da pesquisa é incluído no final da mensagem. Você escolhe os contatos no próprio WhatsApp.</p>
      <a className={ui.primary} href={whatsappUrl(message, url)} target="_blank" rel="noopener noreferrer">Compartilhar no WhatsApp ↗</a>
    </div>
    <div className={css.shareBlock}>
      <span className={ui.label}>QR Code</span>
      <svg className={css.qrCode} viewBox={`0 0 ${matrix.length} ${matrix.length}`} shapeRendering="crispEdges" role="img" aria-label="QR Code do link público da pesquisa">
        <rect width={matrix.length} height={matrix.length} fill="#fff" />
        <path d={qrPath(matrix)} fill="#000" />
      </svg>
      <p className={ui.hint}>Imprima em cartazes, mesas ou comprovantes para as pessoas responderem pelo celular.</p>
      <button type="button" className={css.outline} onClick={download}>Baixar imagem (PNG)</button>
      {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    </div>
  </div>
}
