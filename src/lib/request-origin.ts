/** Use the incoming Host, since Next.js may build nextUrl with its bind hostname. */
export function isSameOriginRequest(headers: Headers, requestUrl: string): boolean {
  const origin = headers.get('origin')
  const host = headers.get('host')
  const site = headers.get('sec-fetch-site')
  if (!origin || !host || (site && site !== 'same-origin')) return false
  try {
    const protocol = headers.get('x-forwarded-proto') || new URL(requestUrl).protocol.slice(0, -1)
    if (protocol !== 'http' && protocol !== 'https') return false
    // Accept a single authority only; never trust a forwarded host as an extra origin.
    if (/[\s,/@?#\\]/.test(host)) return false
    const expected = new URL(`${protocol}://${host}`)
    const supplied = new URL(origin)
    return supplied.origin === origin && supplied.origin === expected.origin
  } catch {
    return false
  }
}
