/// <reference types="node" />
// The reference is for Vercel: it typechecks each function with its own
// defaults, not tsconfig.node.json, and reported `process` unknown (COD-631).
// Anonymous in-app feedback → GitHub issue. The client POSTs a short message;
// this function files it on the repo using a server-side token the browser
// never sees. Public endpoint, so it is deliberately defensive: tight input
// caps, a honeypot field, a per-IP limit kept in the Blob store, and no user
// text that can render as Markdown or ping a GitHub user (API-3).

import { clientIp, take, tooMany } from './_limit.js'

export const config = { runtime: 'nodejs' }

interface Req {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: {
    message?: string
    category?: string
    contact?: string
    meta?: { url?: string; version?: number; ua?: string }
    hp?: string // honeypot — bots fill it, humans never see it
  }
}
interface Res {
  status: (n: number) => Res
  json: (b: unknown) => void
  setHeader: (k: string, v: string) => void
}

const CATEGORIES = ['bug', 'idea', 'praise', 'other'] as const
const REPO = process.env.GITHUB_REPO || 'SathishKumarAI/bujo'

/**
 * Ten issues an hour per IP, durable across instances (`api/_limit.ts`).
 * A person sends one note, maybe three in a bad session; ten an hour is
 * above that and still stops a script filing hundreds on the owner's token.
 */
export const FEEDBACK_LIMIT = { max: 10, windowMs: 60 * 60_000 }

/** A zero-width space after every `@`, so no text can notify a GitHub user. */
const unmention = (s: string) => s.replace(/@/g, '@​')
/** Strings only, capped, mentions broken. */
const clean = (v: unknown, max: number) => (typeof v === 'string' ? unmention(v.trim().slice(0, max)) : '')
/** A fence longer than any run of backticks inside, so the text cannot close it. */
const fenced = (s: string) => {
  const fence = '`'.repeat(Math.max(3, ...(s.match(/`+/g) ?? []).map((r) => r.length + 1)))
  return `${fence}text\n${s}\n${fence}`
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return }

  const token = process.env.GITHUB_TOKEN
  if (!token) { res.status(503).json({ error: 'feedback not configured' }); return }

  const b = req.body || {}
  if (b.hp) { res.status(200).json({ ok: true }); return } // honeypot tripped → silently drop

  const message = typeof b.message === 'string' ? b.message.trim() : ''
  if (message.length < 3 || message.length > 5000) { res.status(400).json({ error: 'message must be 3–5000 chars' }); return }

  const category = CATEGORIES.includes(b.category as (typeof CATEGORIES)[number]) ? b.category! : 'other'
  const contact = clean(b.contact, 200)

  const wait = await take('feedback-ip', clientIp(req.headers), FEEDBACK_LIMIT.max, FEEDBACK_LIMIT.windowMs)
  if (wait) { tooMany(res, wait, 'Too many notes from this network. Try again in an hour.'); return }

  const meta = b.meta && typeof b.meta === 'object' ? b.meta : {}
  const url = clean(meta.url, 300)
  const ua = clean(meta.ua, 300)
  const version = typeof meta.version === 'number' && Number.isFinite(meta.version) ? meta.version : null
  const title = `[feedback:${category}] ${unmention(message.split('\n')[0].slice(0, 70))}`
  // Everything the caller typed goes inside the fence. Only the allow-listed
  // category and a number sit outside it.
  const typed = [
    unmention(message),
    '',
    `contact: ${contact || '(none)'}`,
    ...(url ? [`url: ${url}`] : []),
    ...(ua ? [`ua: ${ua}`] : []),
  ].join('\n')
  const body = [
    fenced(typed),
    '',
    `- category: ${category}`,
    ...(version != null ? [`- data version: ${version}`] : []),
    '- via: in-app feedback',
  ].join('\n')

  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'bujo-feedback',
      },
      body: JSON.stringify({ title, body, labels: ['feedback', category] }),
    })
    if (!r.ok) {
      // Don't leak GitHub's token-scoped error detail to the client.
      console.error('feedback: github', r.status, await r.text().catch(() => ''))
      res.status(502).json({ error: 'could not file feedback' })
      return
    }
    const issue = (await r.json()) as { html_url?: string; number?: number }
    res.status(200).json({ ok: true, url: issue.html_url, number: issue.number })
  } catch (e) {
    console.error('feedback: error', e)
    res.status(500).json({ error: 'unexpected error' })
  }
}
