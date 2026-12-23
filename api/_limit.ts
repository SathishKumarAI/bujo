/// <reference types="node" />
// Attempt limits for the public functions (API-1, API-2, API-3), kept in the
// Vercel Blob store `api/sync.ts` already uses: no new service, no new
// dependency. The underscore keeps this file from being deployed as a function.
//
// Owns: one small JSON record per (kind, key) at `limits/<kind>/<hmac>.json`.
// Does not own: the numbers. Each caller states its own limit and says why
// it is above what a real person does.
//
// The key is an HMAC, not the IP or the sync code. The store is public, and a
// plain hash of an IPv4 address is reversed in seconds by trying all 2^32.
//
// Fail open: if the store cannot be read or written, the request goes ahead.
// A store hiccup must not stop a real person from saving their journal.
//
// shortcut: read then write, no compare-and-swap, so two requests at the same
// instant can both count as one. A limit here is a brake on abuse, not an
// exact count. Upgrade to a store with atomic increments if that matters.

import { createHmac } from 'node:crypto'
import { list, put } from '@vercel/blob'

type Headers = Record<string, string | string[] | undefined> | undefined
interface Res { status: (n: number) => Res; json: (b: unknown) => void; setHeader: (k: string, v: string) => void }

/** The caller's IP. Vercel sets `x-forwarded-for` itself; a client value does not reach the function. */
export function clientIp(headers: Headers): string {
  const xff = headers?.['x-forwarded-for']
  const raw = Array.isArray(xff) ? xff[0] : xff
  return (raw || '').split(',')[0].trim() || 'unknown'
}

const pathFor = (kind: string, key: string) =>
  `limits/${kind}/${createHmac('sha256', process.env.BLOB_READ_WRITE_TOKEN || 'bujo-limits').update(key).digest('hex').slice(0, 40)}.json`

async function read<T>(kind: string, key: string): Promise<T | null> {
  const { blobs } = await list({ prefix: pathFor(kind, key), limit: 1 })
  if (!blobs.length) return null
  // Cache-bust: the blob URL is CDN-backed and this record changes often.
  const r = await fetch(`${blobs[0].url}?t=${Date.now()}`)
  try { return JSON.parse(await r.text()) as T } catch { return null }
}

async function write(kind: string, key: string, rec: unknown): Promise<void> {
  await put(pathFor(kind, key), JSON.stringify(rec), {
    access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json',
  })
}

/**
 * Count one attempt in a fixed window. Returns 0 when it is allowed, or the
 * seconds until the window ends when it is over `max`. An attempt over the
 * limit is not written, so a flood costs one read per request, not two.
 */
export async function take(kind: string, key: string, max: number, windowMs: number): Promise<number> {
  try {
    const now = Date.now()
    const w = Math.floor(now / windowMs)
    const rec = await read<{ w: number; n: number }>(kind, key)
    const n = (rec?.w === w ? rec.n : 0) + 1
    if (n > max) return Math.ceil(((w + 1) * windowMs - now) / 1000)
    await write(kind, key, { w, n })
    return 0
  } catch (e) {
    console.error(`bujo/limit: ${kind} store unavailable`, e)
    return 0
  }
}

/** Free misses before the backoff starts, and its first and longest wait. */
export const BACKOFF = { free: 10, firstMs: 60_000, maxMs: 24 * 60 * 60_000, forgetMs: 24 * 60 * 60_000 }
type Misses = { n: number; last: number; until: number }

/** Seconds the caller must wait before the next guess, or 0. */
export async function waitFor(kind: string, key: string): Promise<number> {
  try {
    const rec = await read<Misses>(kind, key)
    const left = (rec?.until ?? 0) - Date.now()
    return left > 0 ? Math.ceil(left / 1000) : 0
  } catch (e) {
    console.error(`bujo/limit: ${kind} store unavailable`, e)
    return 0
  }
}

/**
 * Record one wrong guess. After {@link BACKOFF.free} misses each new miss
 * doubles the wait, from one minute up to one day. A day with no miss
 * forgets the count. `ok` clears it, so the owner never carries old misses.
 */
export async function noteGuess(kind: string, key: string, ok: boolean): Promise<void> {
  try {
    const now = Date.now()
    const rec = await read<Misses>(kind, key)
    if (ok) { if (rec?.n) await write(kind, key, { n: 0, last: now, until: 0 }); return }
    const n = (rec && now - rec.last < BACKOFF.forgetMs ? rec.n : 0) + 1
    const until = n > BACKOFF.free ? now + Math.min(BACKOFF.firstMs * 2 ** (n - BACKOFF.free - 1), BACKOFF.maxMs) : 0
    await write(kind, key, { n, last: now, until })
  } catch (e) {
    console.error(`bujo/limit: ${kind} store unavailable`, e)
  }
}

/** The 429 every limit returns: a plain message and `Retry-After` in seconds. */
export function tooMany(res: Res, seconds: number, message: string): void {
  res.setHeader('Retry-After', String(seconds))
  res.status(429).json({ error: message, retryAfter: seconds })
}
