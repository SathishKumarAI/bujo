/// <reference types="node" />
// The reference is for Vercel: it typechecks each function with its own
// defaults, not tsconfig.node.json, and reported `process` unknown (COD-631).
//
// HEALTH PROVIDERS · one function for every OAuth health source.
//
//   GET  ?provider=oura|garmin|google-health  -> { configured, clientId }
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
// only its exact paths are forwarded, only GET from the browser, only the four
// query params. Google's daily roll-ups go upstream as a POST whose body this
// file builds from the two checked days (`googleUpstream`).
// No token, code or provider body is ever logged.
//
// PROVIDERS is a copy of the hosts, paths and env names in
// `src/lib/import/providers.ts`: a function cannot import from `src/` here
// (ESM on Node needs extensions the app's imports do not have).
// `api/_health-token.test.ts` fails when the two disagree.

import { createHash, timingSafeEqual } from 'node:crypto'
import { clientIp, noteGuess, tooMany, waitFor } from './_limit.js'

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
  /** Revoke as a form POST of `token=` (Google) instead of a GET with `access_token=` (Oura). */
  revokePost?: boolean
  /** Builds the upstream request from the two days and the page token, and unwraps the reply. Default: Oura's. */
  upstream?: (path: string, q: { start_date?: string; end_date?: string; next_token?: string }) =>
    { url: string; init: { method: string; body?: string; headers?: Record<string, string> }; unwrap: (b: Record<string, unknown>) => unknown } | null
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
  'google-health': {
    tokenUrl: 'https://oauth2.googleapis.com/token',
    revokeUrl: 'https://oauth2.googleapis.com/revoke',
    revokePost: true,
    apiBase: 'https://health.googleapis.com',
    paths: [
      '/v4/users/me/dataTypes/sleep/dataPoints',
      '/v4/users/me/dataTypes/daily-resting-heart-rate/dataPoints',
      '/v4/users/me/dataTypes/exercise/dataPoints',
      '/v4/users/me/dataTypes/weight/dataPoints',
      '/v4/users/me/dataTypes/body-fat/dataPoints',
      '/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp',
      '/v4/users/me/dataTypes/active-energy-burned/dataPoints:dailyRollUp',
    ],
    env: ['GOOGLE_HEALTH_CLIENT_ID', 'GOOGLE_HEALTH_CLIENT_SECRET'],
    upstream: googleUpstream,
  },
}

/**
 * The AIP-160 filter field per listed data type: a day field is filtered on
 * the day, a sleep on its END (Google refuses a start filter on sleep).
 * shortcut: the `dailyRestingHeartRate` and `bodyFat` prefixes follow the
 * documented `dailyHeartRateVariability.date` example, not a sample of their
 * own; a 400 on the first real fetch means the prefix is snake_case.
 */
const GOOGLE_FILTER: Record<string, string> = {
  sleep: 'sleep.interval.civil_end_time',
  exercise: 'exercise.interval.civil_start_time',
  'daily-resting-heart-rate': 'dailyRestingHeartRate.date',
  weight: 'weight.sample_time.civil_time',
  'body-fat': 'bodyFat.sample_time.civil_time',
}

/**
 * Google Health v4. The client sends only two days and a page token, exactly
 * as for Oura; the filter string and the roll-up body are built HERE from
 * values already checked against `DAY`, so nothing the browser sends reaches
 * the filter. The reply is unwrapped to Oura's `{ data, next_token }`.
 */
function googleUpstream(path: string, q: { start_date?: string; end_date?: string; next_token?: string }) {
  const type = path.match(/\/dataTypes\/([a-z-]+)\//)?.[1]
  if (!type || !q.start_date || !q.end_date) return null
  const unwrap = (b: Record<string, unknown>) => ({
    data: (b.dataPoints ?? b.rollupDataPoints ?? []) as unknown[],
    next_token: typeof b.nextPageToken === 'string' && b.nextPageToken ? b.nextPageToken : null,
  })
  if (path.endsWith(':dailyRollUp')) {
    const date = (d: string) => { const [year, month, day] = d.split('-').map(Number); return { date: { year, month, day } } }
    const body: Record<string, unknown> = { range: { start: date(q.start_date), end: date(q.end_date) }, windowSizeDays: 1 }
    if (q.next_token) body.pageToken = q.next_token
    return { url: `https://health.googleapis.com${path}`, init: { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }, unwrap }
  }
  const field = GOOGLE_FILTER[type]
  if (!field) return null
  const params = new URLSearchParams({ filter: `${field} >= "${q.start_date}" AND ${field} < "${q.end_date}"` })
  if (q.next_token) params.set('pageToken', q.next_token)
  return { url: `https://health.googleapis.com${path}?${params}`, init: { method: 'GET' }, unwrap }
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
 *
 * Wrong guesses back off per IP (API-2, `BACKOFF` in `_limit.ts`): ten free
 * misses, then a wait that doubles from one minute to one day. The owner
 * sends the right passphrase once a day, so ten typos in a row is not a real
 * person; an online guesser gets about 20 tries a day instead of thousands a
 * minute. Per IP, not global, so a guesser cannot lock the owner out.
 */
async function mint(p: ServerProvider, passphrase: string | null, req: Req, res: Res) {
  const k = keys(p)
  if (!k) { res.status(503).json({ error: 'not configured' }); return }
  const ip = clientIp(req.headers)
  const wait = await waitFor('garmin-miss', ip)
  if (wait) { tooMany(res, wait, 'Too many wrong passphrases. Wait and try again.'); return }
  const right = !!passphrase && timingSafeEqual(digest(passphrase), digest(k.secret))
  await noteGuess('garmin-miss', ip, right)
  if (!right) { res.status(401).json({ error: 'wrong passphrase' }); return }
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
      const up = p.upstream?.(path, Object.fromEntries(q))
      if (p.upstream && !up) { res.status(400).json({ error: 'start_date and end_date are required' }); return }
      const headers = { Authorization: auth, 'User-Agent': UA, Accept: 'application/json', ...up?.init.headers }
      const r = await fetch(up?.url ?? `${p.apiBase}${path}?${q}`, { method: up?.init.method ?? 'GET', body: up?.init.body, headers })
      const body = await r.text()
      res.status(r.status).json(r.ok ? (up ? up.unwrap(JSON.parse(body)) : JSON.parse(body)) : { error: 'provider refused', status: r.status })
      return
    }

    if (req.method === 'POST') {
      const b = req.body ?? {}
      const p = PROVIDERS[text(b.provider, 32) ?? '']
      if (!p) { res.status(404).json({ error: 'unknown provider' }); return }
      if (p.auth === 'key' && (b.action === 'exchange' || b.action === 'refresh')) {
        await mint(p, text(b.action === 'exchange' ? b.passphrase : b.refreshToken, 256), req, res)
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
        const r = p.revokePost
          ? await fetch(p.revokeUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, body: new URLSearchParams({ token: accessToken }).toString() })
          : await fetch(`${p.revokeUrl}?${new URLSearchParams({ access_token: accessToken })}`, { headers: { 'User-Agent': UA } }) // shortcut: GET per the documented URL shape, method not stated; confirm with real keys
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
