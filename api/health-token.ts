/// <reference types="node" />
// The reference is for Vercel: it typechecks each function with its own
// defaults, not tsconfig.node.json, and reported `process` unknown (COD-631).
//
// HEALTH PROVIDERS · one function for every OAuth health source.
//
//   GET  ?provider=oura                       -> { configured, clientId }
//   GET  ?provider=oura&path=/v2/...&start_date=..&end_date=..[&next_token=..]
//        with `Authorization: Bearer <token>` -> the provider's JSON, forwarded
//   POST { action: 'exchange', provider, code, verifier, redirectUri }
//   POST { action: 'refresh',  provider, refreshToken }
//   POST { action: 'revoke',   provider, accessToken }
//   POST { action: 'exchange', provider: 'garmin', passphrase } (a key provider;
//        `refresh` sends the passphrase as `refreshToken`) -> { accessToken, expiresIn }
//   POST exchange/refresh      -> { accessToken, refreshToken, expiresIn }
//
// Why a proxy at all: Oura's API sends no CORS headers, so the browser cannot
// read it, and the token call needs the client secret, which must never reach
// the bundle. Why one function: Vercel limits functions per project.
//
// The security boundary is PROVIDERS below. Only its hosts are ever called,
// only its exact paths are forwarded, only GET, only the four query params.
// No token, code or provider body is ever logged.
//
// PROVIDERS is a copy of the hosts, paths and env names in
// `src/lib/import/providers.ts`: a function cannot import from `src/` here
// (ESM on Node needs extensions the app's imports do not have).
// `api/_health-token.test.ts` fails when the two disagree.

import { createHash, timingSafeEqual } from 'node:crypto'

export const config = { runtime: 'nodejs' }

interface Req {
  method?: string
  query: Record<string, string | string[] | undefined>
  headers: Record<string, string | string[] | undefined>
  body?: Record<string, unknown>
}
interface Res {
  status: (n: number) => Res
  json: (b: unknown) => void
  setHeader: (k: string, v: string) => void
}

interface ServerProvider {
  tokenUrl: string
  revokeUrl?: string
  apiBase: string
  paths: readonly string[]
  env: readonly [string, string]
  /** `key`: env[0] is a personal API key, env[1] the owner's passphrase. See `mint`. */
  auth?: 'key'
  /** `epoch`: the provider takes the day window as epoch seconds, not as days. */
  range?: 'epoch'
}

export const PROVIDERS: Record<string, ServerProvider> = {
  oura: {
    tokenUrl: 'https://api.ouraring.com/oauth/token',
    revokeUrl: 'https://api.ouraring.com/oauth/revoke',
    apiBase: 'https://api.ouraring.com',
    paths: ['/v2/usercollection/sleep', '/v2/usercollection/daily_activity', '/v2/usercollection/workout'],
    env: ['OURA_CLIENT_ID', 'OURA_CLIENT_SECRET'],
  },
  // Garmin Personal API: the key never leaves this function. Only the token
  // call is documented (developer.garmin.com/gc-developer-program/personal/
  // personal-api/, read 2026-12-23). shortcut: apiBase, paths and the epoch
  // params are the Health API's pull shape, unverified here; fix with a real key.
  garmin: {
    auth: 'key',
    tokenUrl: 'https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token',
    apiBase: 'https://personal.connectapi.garmin.com',
    paths: ['/wellness-api/rest/dailies', '/wellness-api/rest/sleeps', '/wellness-api/rest/activities'],
    env: ['GARMIN_PERSONAL_API_KEY', 'GARMIN_OWNER_PASSPHRASE'],
    range: 'epoch',
  },
}

const UA = 'bujo-health/1.0' // Oura answers 403 to a request with no User-Agent
const DAY = /^\d{4}-\d{2}-\d{2}$/
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const text = (v: unknown, max: number) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null)

function keys(p: ServerProvider): { id: string; secret: string } | null {
  const id = process.env[p.env[0]]
  const secret = process.env[p.env[1]]
  return id && secret ? { id, secret } : null
}

const digest = (s: string) => createHash('sha256').update(s).digest()

/**
 * A key provider's token. The key is the OWNER's account, and this function
 * is public, so a token is minted only for a caller who sends the owner's
 * passphrase; without that check any visitor could read the owner's health
 * data. No refresh token exists: the client re-sends the passphrase daily.
 */
async function mint(p: ServerProvider, passphrase: string | null, res: Res) {
  const k = keys(p)
  if (!k) { res.status(503).json({ error: 'not configured' }); return }
  if (!passphrase || !timingSafeEqual(digest(passphrase), digest(k.secret))) { res.status(401).json({ error: 'wrong passphrase' }); return }
  const r = await fetch(p.tokenUrl, { method: 'POST', headers: { Authorization: `ApiKey ${k.id}`, 'User-Agent': UA, Accept: 'application/json' } })
  if (!r.ok) { res.status(r.status === 400 || r.status === 401 || r.status === 403 ? 401 : 502).json({ error: 'token call refused', status: r.status }); return }
  // shortcut: the reply's field names are not published; both spellings taken.
  const b = (await r.json()) as Record<string, unknown>
  const at = b.access_token ?? b.accessToken
  const exp = b.expires_in ?? b.expiresIn
  if (typeof at !== 'string' || !at) { res.status(502).json({ error: 'no token in reply' }); return }
  res.status(200).json({ accessToken: at, expiresIn: typeof exp === 'number' ? exp : 86400 })
}

async function tokenCall(p: ServerProvider, form: Record<string, string>, res: Res) {
  const k = keys(p)
  if (!k) { res.status(503).json({ error: 'not configured' }); return }
  const r = await fetch(p.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Accept: 'application/json' },
    body: new URLSearchParams({ ...form, client_id: k.id, client_secret: k.secret }).toString(),
  })
  // Status only: the provider's error body can echo the code or the token.
  if (!r.ok) { res.status(r.status === 400 || r.status === 401 ? 401 : 502).json({ error: 'token call refused', status: r.status }); return }
  const b = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number }
  if (!b.access_token) { res.status(502).json({ error: 'no token in reply' }); return }
  res.status(200).json({ accessToken: b.access_token, refreshToken: b.refresh_token, expiresIn: b.expires_in })
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      const p = PROVIDERS[one(req.query.provider) ?? '']
      if (!p) { res.status(404).json({ error: 'unknown provider' }); return }
      const path = one(req.query.path)
      if (!path) {
        const k = keys(p)
        // The client id is public by design (it is in every authorize URL).
        // A key provider's env[0] is a SECRET key: never sent.
        res.status(200).json({ configured: !!k, clientId: p.auth === 'key' ? null : k?.id ?? null })
        return
      }
      if (!p.paths.includes(path)) { res.status(403).json({ error: 'path not allowed' }); return }
      const auth = one(req.headers.authorization)
      if (!auth || !/^Bearer [\w.~+/=-]{8,4096}$/.test(auth)) { res.status(401).json({ error: 'no token' }); return }
      const q = new URLSearchParams()
      for (const name of ['start_date', 'end_date']) {
        const v = one(req.query[name])
        if (v !== undefined) {
          if (!DAY.test(v)) { res.status(400).json({ error: `${name} is not a day` }); return }
          if (p.range === 'epoch') q.set(name === 'start_date' ? 'uploadStartTimeInSeconds' : 'uploadEndTimeInSeconds', String(Date.parse(`${v}T00:00:00Z`) / 1000))
          else q.set(name, v)
        }
      }
      const next = one(req.query.next_token)
      if (next !== undefined) {
        if (!/^[\w.~+/=-]{1,1024}$/.test(next)) { res.status(400).json({ error: 'bad next_token' }); return }
        q.set('next_token', next)
      }
      const r = await fetch(`${p.apiBase}${path}?${q}`, { headers: { Authorization: auth, 'User-Agent': UA, Accept: 'application/json' } })
      const body = await r.text()
      res.status(r.status).json(r.ok ? JSON.parse(body) : { error: 'provider refused', status: r.status })
      return
    }

    if (req.method === 'POST') {
      const b = req.body ?? {}
      const p = PROVIDERS[text(b.provider, 32) ?? '']
      if (!p) { res.status(404).json({ error: 'unknown provider' }); return }
      if (p.auth === 'key' && (b.action === 'exchange' || b.action === 'refresh')) {
        await mint(p, text(b.action === 'exchange' ? b.passphrase : b.refreshToken, 256), res)
        return
      }
      if (b.action === 'exchange') {
        const code = text(b.code, 2048)
        const verifier = text(b.verifier, 128)
        const redirectUri = text(b.redirectUri, 512)
        if (!code || !verifier || verifier.length < 43 || !redirectUri || !/^https?:\/\//.test(redirectUri)) {
          res.status(400).json({ error: 'code, verifier and redirectUri are required' }); return
        }
        await tokenCall(p, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri }, res)
        return
      }
      if (b.action === 'refresh') {
        const refreshToken = text(b.refreshToken, 4096)
        if (!refreshToken) { res.status(400).json({ error: 'refreshToken is required' }); return }
        await tokenCall(p, { grant_type: 'refresh_token', refresh_token: refreshToken }, res)
        return
      }
      if (b.action === 'revoke') {
        const accessToken = text(b.accessToken, 4096)
        if (!accessToken || !p.revokeUrl) { res.status(400).json({ error: 'nothing to revoke' }); return }
        const r = await fetch(`${p.revokeUrl}?${new URLSearchParams({ access_token: accessToken })}`, { headers: { 'User-Agent': UA } }) // shortcut: GET per the documented URL shape, method not stated; confirm with real keys
        res.status(200).json({ revoked: r.ok })
        return
      }
      res.status(400).json({ error: 'unknown action' })
      return
    }

    res.status(405).json({ error: 'method' })
  } catch {
    // Deliberately no detail: a thrown fetch error can carry the URL, and the
    // proxy URL carries no secret, but the revoke URL does.
    res.status(502).json({ error: 'provider unreachable' })
  }
}
