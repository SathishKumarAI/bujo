/**
 * CONNECTED DEVICES · OAuth (PKCE), token storage and "fetch on open" for
 * every provider in `providers.ts`.
 *
 * OWNS: the authorize redirect, finishing the return on `?health=<id>`, the
 * token in `localStorage`, refresh, and the paged GETs through our proxy.
 * DOES NOT OWN: the journal. It never sees one: planning and the fetch-on-open
 * order are `sync.ts`, the write is the caller's `apply`, the drawing (`components/settings/HealthConnectCard.tsx`),
 * field mapping (the provider parser), or any secret (`api/health-token.ts`).
 *
 * Every request here goes to `/api/health-token` on our own origin: Oura sends
 * no CORS headers, so the browser cannot call it directly, and the client
 * secret must stay on the server. That is why `vercel.json` gains no host.
 *
 * Where the token lives, and why: `localStorage['bujo:health:<id>']`. Outside
 * `bujo:data`, so it never rides a sync or a backup file (`downloadBackup`
 * exports the journal only); inside the `bujo:` prefix, so "Erase everything"
 * (`lib/wipe.ts`) removes it. With a passcode set the value is sealed text
 * (`{"v":3,iv,data}` under the data key, `dataKey.ts`) and the plain token lives only in `cache`
 * while unlocked (DATA-2); Garmin's owner passphrase rides in the same value. The PKCE verifier and the returned code live in
 * `sessionStorage` for the length of one redirect.
 */
import { addDays } from '../date'
import { HEALTH_PROVIDERS, providerById, type HealthProvider, type HealthProviderId } from './providers'
import { RETURN_KEY, CONN_PREFIX } from './healthReturn'
import { dataKeyOpen, isSealedText, openText, sealText } from '../dataKey'

const ENDPOINT = '/api/health-token'
const PKCE_KEY = 'bujo:health:pkce'
const connKey = (id: string) => `bujo:health:${id}`

/** Fetch on open only when the last one is older than this. */
export const FETCH_EVERY_MIN = 30
/** First fetch reaches back this far. */
export const BACKFILL_DAYS = 30
/** Rings rescore last night after the morning sync: re-read this many days every time. */
export const REFETCH_DAYS = 2
/** A runaway `next_token` loop stops here. */
const MAX_PAGES = 20

export interface Connection {
  accessToken: string
  refreshToken?: string
  /** ms epoch. */
  expiresAt: number
  /** Last fetch that reached the provider. */
  lastFetchAt?: number
  /** Last attempt, failed or not: what "due" counts from, so an outage is not retried on every open. */
  lastTryAt?: number
  /** Newest day any fetch returned data for. */
  lastDay?: string
  /** One quiet line for the Settings row. */
  status?: string
  /** The token is gone or refused: the row offers Connect again. */
  reconnect?: boolean
}

// ── storage ────────────────────────────────────────────────────────────────

const listeners = new Set<() => void>()
const cache = new Map<string, Connection | null>()

function local(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}
function session(): Storage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

export function loadConnection(id: HealthProviderId): Connection | null {
  if (cache.has(id)) return cache.get(id)!
  let c: Connection | null
  try {
    const raw = local()?.getItem(connKey(id))
    // Sealed and still locked: report none, and do not cache the "none".
    if (isSealedText(raw)) return null
    const parsed = raw ? (JSON.parse(raw) as Connection) : null
    c = parsed && typeof parsed.accessToken === 'string' ? parsed : null
  } catch { c = null }
  cache.set(id, c)
  return c
}

// Sealed writes run one after another, each encrypting the NEWEST value in
// `cache`, so two quick saves cannot land out of order.
let sealing: Promise<void> = Promise.resolve()
/** Resolves when every queued sealed write has landed. */
export const connectionsSettled = () => sealing

function writeSealed(id: string) {
  sealing = sealing.then(async () => {
    const c = cache.get(id)
    if (!c) return
    const sealed = await sealText(JSON.stringify(c))
    if (!cache.get(id)) return // disconnected while encrypting: that wins
    local()?.setItem(connKey(id), sealed)
  }).catch((e) => console.error('bujo: could not seal a health token', e))
}

export function saveConnection(id: HealthProviderId, c: Connection | null) {
  cache.set(id, c)
  try {
    if (!c) local()?.removeItem(connKey(id))
    else if (dataKeyOpen()) writeSealed(id)
    else local()?.setItem(connKey(id), JSON.stringify(c))
  } catch { /* storage blocked: the connection lasts this tab */ }
  listeners.forEach((l) => l())
}

const storedIds = (): string[] => {
  const s = local()
  return s ? Object.keys(s).filter((k) => k.startsWith(CONN_PREFIX) && k !== PKCE_KEY).map((k) => k.slice(CONN_PREFIX.length)) : []
}

/**
 * Unlock, and set a passcode (data key open): load every sealed token into
 * memory, and seal any plain one. A token is sealed, read back and compared
 * BEFORE the plain value is overwritten, so a stop part way leaves each key old
 * or new, never lost. Idempotent. Throws on a value the key cannot open.
 */
export async function sealConnections(): Promise<void> {
  const s = local()
  for (const id of storedIds()) {
    const raw = s!.getItem(connKey(id))
    if (!raw) continue
    if (isSealedText(raw)) {
      const plain = await openText(raw)
      if (plain === undefined) throw new Error('A stored health token could not be decrypted.')
      cache.set(id, JSON.parse(plain) as Connection)
      continue
    }
    const parsed = JSON.parse(raw)
    if (typeof parsed?.accessToken !== 'string') continue
    const sealed = await sealText(raw)
    if ((await openText(sealed)) !== raw) throw new Error('A sealed token failed its check.')
    s!.setItem(connKey(id), sealed)
    cache.set(id, parsed as Connection)
  }
  listeners.forEach((l) => l())
}

/** Remove the passcode: write every sealed token back as plain. Throws before it changes a key it cannot open. */
export async function releaseConnections(): Promise<void> {
  await sealing
  const s = local()
  for (const id of storedIds()) {
    const raw = s!.getItem(connKey(id))
    if (!isSealedText(raw)) continue
    const plain = await openText(raw)
    if (plain === undefined) throw new Error('A stored health token could not be decrypted.')
    s!.setItem(connKey(id), plain)
  }
}

export const patchConnection = (id: HealthProviderId, p: Partial<Connection>) => {
  const c = loadConnection(id)
  if (c) saveConnection(id, { ...c, ...p })
}

/** For `useSyncExternalStore`. A wipe in another tab arrives as a `storage` event. */
export function subscribeConnections(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => { if (!e.key || e.key.startsWith('bujo:health:')) { cache.clear(); l() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage) }
}

// ── the server ────────────────────────────────────────────────────────────

export interface ProviderConfig { configured: boolean; clientId: string | null }

/** Whether the owner has put the keys in Vercel. Anything but a clear yes is "not set up". */
export async function getConfig(id: HealthProviderId): Promise<ProviderConfig> {
  try {
    const r = await fetch(`${ENDPOINT}?provider=${id}`, { headers: { Accept: 'application/json' } })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return { configured: false, clientId: null }
    const b = (await r.json()) as Partial<ProviderConfig>
    // A key provider (Garmin) has no client id: the key is never sent here.
    const keyed = providerById(id)?.auth === 'key'
    return { configured: b.configured === true && (keyed || typeof b.clientId === 'string'), clientId: typeof b.clientId === 'string' ? b.clientId : null }
  } catch {
    return { configured: false, clientId: null }
  }
}

interface TokenReply { accessToken?: string; refreshToken?: string; expiresIn?: number; error?: string }

async function post(body: Record<string, string>): Promise<{ ok: boolean; status: number; body: TokenReply }> {
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const b = (await r.json().catch(() => ({}))) as TokenReply
  return { ok: r.ok, status: r.status, body: b }
}

const toConnection = (b: TokenReply, prev?: Connection | null): Connection => ({
  ...(prev ?? {}),
  accessToken: b.accessToken!,
  // Oura's refresh token is single use: always keep the newest one.
  refreshToken: b.refreshToken ?? prev?.refreshToken,
  expiresAt: Date.now() + (b.expiresIn ?? 3600) * 1000,
  reconnect: false,
})

// ── PKCE and the redirect ─────────────────────────────────────────────────

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export function randomVerifier(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(48))) // 64 chars, inside 43..128
}

export async function challengeOf(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
}

/** Exact string registered at the provider. The owner registers this, per origin. */
export const redirectUri = (id: HealthProviderId, origin = location.origin) => `${origin}/?health=${id}`

/** Build the consent URL and remember `state` + verifier for the return. */
export async function authorizeUrl(p: HealthProvider, clientId: string, origin = location.origin): Promise<string> {
  const verifier = randomVerifier()
  const state = randomVerifier()
  session()?.setItem(PKCE_KEY, JSON.stringify({ id: p.id, state, verifier }))
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri(p.id, origin),
    scope: p.scopes.join(' '),
    state,
    code_challenge: await challengeOf(verifier),
    code_challenge_method: 'S256',
    ...p.authParams,
  })
  return `${p.authorizeUrl}?${q}`
}

/**
 * Finish a captured return: check `state`, exchange the code. Returns the
 * provider id it connected, or null when there was no return to finish.
 * Throws an Error whose message is written to be shown.
 */
export async function finishReturn(): Promise<HealthProviderId | null> {
  const s = session()
  const raw = s?.getItem(RETURN_KEY)
  if (!raw) return null
  s?.removeItem(RETURN_KEY)
  const pkceRaw = s?.getItem(PKCE_KEY)
  s?.removeItem(PKCE_KEY)
  const ret = JSON.parse(raw) as { id: string; code: string | null; state: string | null; error: string | null }
  const p = providerById(ret.id)
  if (!p) return null
  if (ret.error) throw new Error(ret.error === 'access_denied' ? `${p.label} was not connected: access was declined` : `${p.label} said: ${ret.error}`)
  const pkce = pkceRaw ? (JSON.parse(pkceRaw) as { id: string; state: string; verifier: string }) : null
  // A return this tab did not start, or a forged one: never exchange it.
  if (!pkce || pkce.id !== p.id || !ret.state || pkce.state !== ret.state || !ret.code) {
    throw new Error(`${p.label} was not connected: the sign-in did not start here. Try Connect again`)
  }
  const r = await post({ action: 'exchange', provider: p.id, code: ret.code, verifier: pkce.verifier, redirectUri: redirectUri(p.id) })
  if (!r.ok || !r.body.accessToken) throw new Error(`${p.label} was not connected (${r.status}). Try Connect again`)
  saveConnection(p.id, toConnection(r.body))
  return p.id
}

/**
 * Connect a key provider (Garmin): the server checks the owner's passphrase
 * and mints a token from the key it holds. The passphrase is kept as the
 * connection's `refreshToken`, because re-minting IS the refresh (no refresh
 * token exists), so `freshToken` needs no second path.
 */
export async function connectWithPassphrase(p: HealthProvider, passphrase: string) {
  const r = await post({ action: 'exchange', provider: p.id, passphrase })
  if (r.status === 401) throw new Error(`${p.label} was not connected: that passphrase is not the one set in Vercel`)
  if (!r.ok || !r.body.accessToken) throw new Error(`${p.label} was not connected (${r.status}). Try again later`)
  saveConnection(p.id, { ...toConnection(r.body), refreshToken: passphrase })
}

/** How long a revoke may take before the app stops waiting for it. */
export const REVOKE_TIMEOUT_MS = 4000

/** What a disconnect did at the provider. Never holds a token: the UI shows it as is. */
export interface RevokeOutcome {
  id: HealthProviderId
  label: string
  revoked: boolean
  /** Set when `revoked` is false: the sentence that tells the person where to finish by hand. */
  manual?: string
}

/**
 * Ask the provider to revoke the grant, through our function (it holds the
 * client secret). A fresh access token first, so an expired one does not
 * turn a good grant into a failed revoke. Resolves `false` on any error or
 * after `timeoutMs`; never throws, so a caller can never be blocked by it.
 */
async function revokeAt(p: HealthProvider, c: Connection, timeoutMs: number): Promise<boolean> {
  const attempt = (async () => {
    // Not `freshToken`: it SAVES the new token, and a refresh that lands after
    // the timeout would write a token back onto an erased device.
    let token = c.accessToken
    if (c.expiresAt - Date.now() <= 60_000 && c.refreshToken) {
      const r = await post({ action: 'refresh', provider: p.id, refreshToken: c.refreshToken })
      if (r.body.accessToken) token = r.body.accessToken
    }
    const r = await post({ action: 'revoke', provider: p.id, accessToken: token })
    return r.ok && (r.body as { revoked?: unknown }).revoked === true
  })().catch(() => false)
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs) })
  try { return await Promise.race([attempt, late]) } finally { clearTimeout(timer) }
}

/** Revoke at the provider (best effort), then forget the token. Imported days stay. */
export async function disconnect(id: HealthProviderId, timeoutMs = REVOKE_TIMEOUT_MS): Promise<RevokeOutcome> {
  const p = providerById(id)!
  const c = loadConnection(id)
  // A key provider has nothing to revoke: the owner deletes the key in Garmin Connect.
  const revoked = !!c && p.auth !== 'key' && await revokeAt(p, c, timeoutMs)
  saveConnection(id, null)
  return revoked
    ? { id, label: p.label, revoked }
    : { id, label: p.label, revoked, manual: p.auth === 'key'
        ? `${p.label} access stays until you delete the key in ${p.revokeHere}`
        : `Could not reach ${p.label}: disconnect it in ${p.revokeHere}` }
}

/** Disconnect every provider with a token on this device, all at once. For "Erase everything". */
export async function disconnectAll(timeoutMs = REVOKE_TIMEOUT_MS): Promise<RevokeOutcome[]> {
  const ids = HEALTH_PROVIDERS.map((p) => p.id).filter((id) => loadConnection(id))
  return Promise.all(ids.map((id) => disconnect(id, timeoutMs)))
}

// ── fetching ──────────────────────────────────────────────────────────────

/** The token is gone or refused; the row offers Connect again. */
export class Reconnect extends Error {}

async function freshToken(p: HealthProvider): Promise<string> {
  const c = loadConnection(p.id)
  if (!c) throw new Reconnect()
  if (c.expiresAt - Date.now() > 60_000) return c.accessToken
  if (!c.refreshToken) throw new Reconnect()
  const r = await post({ action: 'refresh', provider: p.id, refreshToken: c.refreshToken })
  if (r.status === 400 || r.status === 401) throw new Reconnect()
  if (!r.ok || !r.body.accessToken) throw new Error(`refresh ${r.status}`)
  const next = toConnection(r.body, c)
  saveConnection(p.id, next)
  return next.accessToken
}

/** The parser's key for a path: Google's data type (`…/dataTypes/steps/…`), else Oura's last segment. */
export const docName = (path: string) => path.match(/\/dataTypes\/([a-z-]+)\//)?.[1] ?? path.split('/').pop()!

/** Every page of one collection between two days, through the proxy. */
async function getAll(p: HealthProvider, path: string, from: string, to: string): Promise<unknown[]> {
  const out: unknown[] = []
  let next: string | null = null
  for (let page = 0; page < MAX_PAGES; page++) {
    const q = new URLSearchParams({ provider: p.id, path, start_date: from, end_date: to })
    if (next) q.set('next_token', next)
    const token = await freshToken(p)
    const r = await fetch(`${ENDPOINT}?${q}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
    if (r.status === 401) throw new Reconnect()
    if (!r.ok) throw new Error(`${docName(path)} ${r.status}`)
    // Oura wraps a page as `{ data, next_token }`; Garmin answers a bare array.
    const b = (await r.json()) as { data?: unknown[]; next_token?: string | null } | unknown[]
    if (Array.isArray(b)) { out.push(...b); break }
    out.push(...(b.data ?? []))
    next = b.next_token ?? null
    if (!next) break
  }
  return out
}

/** The window to ask for: back to two days before the newest one we have. */
export function fetchWindow(c: Pick<Connection, 'lastDay'>, today: string): { from: string; to: string } {
  const from = c.lastDay ? addDays(c.lastDay < today ? c.lastDay : today, -REFETCH_DAYS) : addDays(today, -BACKFILL_DAYS)
  // Oura's end_date is exclusive on some collections: ask one past today.
  return { from, to: addDays(today, 1) }
}

/** Should opening the app fetch now? */
export const isDue = (c: Connection | null, now = Date.now()) =>
  !!c && !c.reconnect && now - (c.lastTryAt ?? c.lastFetchAt ?? 0) > FETCH_EVERY_MIN * 60_000

/** Every collection in the provider's `paths`, keyed by endpoint name, for its parser. */
export async function fetchDocs(p: HealthProvider, c: Pick<Connection, 'lastDay'>, today: string) {
  const { from, to } = fetchWindow(c, today)
  const docs: Record<string, { data: unknown[] }> = {}
  for (const path of p.paths) docs[docName(path)] = { data: await getAll(p, path, from, to) }
  return docs
}
