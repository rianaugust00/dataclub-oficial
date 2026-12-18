import type { NextConfig } from 'next'
import path from 'path'

// Cabeçalhos de segurança para todas as rotas.
// O Content-Security-Policy não fica aqui: ele leva um nonce novo a cada requisição e é montado no middleware
// (src/middleware.ts e src/lib/security-headers.ts).
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
]

const STATIC_FILE_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  compress: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Arquivos estáticos não passam pelo middleware (que monta o CSP com nonce das páginas). Um SVG aberto
      // direto no navegador é um documento: sem esta política, um script dentro dele rodaria na origem do app.
      { source: '/:path*.:ext(svg|png|jpg|jpeg|webp|ico|txt|xml)', headers: [{ key: 'Content-Security-Policy', value: STATIC_FILE_CSP }] },
    ]
  },
}

export default nextConfig
