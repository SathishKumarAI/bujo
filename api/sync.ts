import { put, list, copy, del } from '@vercel/blob'
import { clientIp, take, tooMany } from './_limit.js'

// Serverless sync endpoint. The client sends a `code` (a hash of the user's
// secret passphrase — NOT the passphrase) and an already-**encrypted** payload,
// so the server only ever holds ciphertext at an unguessable path. Public blob
// store; security comes from (1) the unguessable path and (2) E2E encryption.
//
// That reasoning is sound for READS and says nothing about writes. The endpoint
// is unauthenticated by design, so before COD-266 a single POST replaced a
// journal permanently: `allowOverwrite: true`, in place, no history, no way
// back. The path being unguessable is not the same as the write being safe, and
// "sync is not a backup" (docs/engineering/AUTH.md) is a statement about version history,
// not a licence to have none at all.
//
// So each overwrite now leaves the previous payload behind at
// `sync/<code>/v<ms>.json`, three deep. `GET ?versions=1` lists them and
// `GET ?v=<ms>` reads one, with the code in the `x-sync-code` header.
//
// ponytail: recovery, not concurrency. There is deliberately no compare-and-
// swap — and in this SDK version there could not be one: `PutCommandOptions`
// exposes no `ifMatch` (only `del` does), so a conditional write would mean
// hand-rolling the REST call. It would also buy less than it looks like: both
// clients already pull-before-push, and a prev-hash check stops no attacker,
// since anyone who can write can first read the hash. If two devices ever race
// hard enough to lose a write, the upgrade is an `ifMatch` put plus a 409 the
// client retries through `resolveIncoming`.

export const config = { runtime: 'nodejs' }

interface Req {
  method?: string
  query: Record<string, string | string[]>
  headers?: Record<string, string | string[] | undefined>
  body?: { code?: string; payload?: string }
}
interface Res {
  status: (n: number) => Res
  json: (b: unknown) => void
  setHeader: (k: string, v: string) => void
  end: () => void
}

const ok = (c?: string) => typeof c === 'string' && /^[a-f0-9]{16,128}$/.test(c)

/**
 * Where the code comes from: the `x-sync-code` header, else the body (POST).
 *
 * Never the query string. A code in a URL is a secret written into serverless
 * access logs, CDN logs, browser history and `Referer` headers (COD-267). The
 * `?code=` fallback stayed one release for cached bundles; AUTH-4 removed it.
 * The client sends the header on GET and the body on POST (`bujocloud.ts`).
 */
function codeFrom(req: Req): string | undefined {
  const h = req.headers?.['x-sync-code']
  const header = Array.isArray(h) ? h[0] : h
  if (header) return header
  if (req.method !== 'GET' && req.body?.code) return req.body.code
  return undefined
}

/**
 * The largest write, in characters of the encrypted payload (API-1).
 *
 * Measured 2026-12-23: the demo journal (`generateDemoData`) is 171 854
 * characters of JSON and 229 443 on the wire after `encryptString`, so 3 MB
 * is 13 times it. A journal grows: the measure in
 * `docs/data-engineering/sync-audit-and-design.md` is 1 321 bytes of JSON a
 * day, about 1 764 on the wire, so a daily user reaches 3 MB in about 4.5
 * years. 1 MB was the first choice and would have stopped a real person in
 * about 18 months. 3 MB stays under Vercel's 4.5 MB body limit, which the
 * platform enforces before this code runs. Raise `BLOB_SYNC_BUDGET` in
 * `src/lib/bujocloud.ts` with this.
 */
export const MAX_PAYLOAD = 3_000_000

/**
 * Write limits (API-1). Reads are not counted: a code is 160 random bits, so
 * a read of a guessed code finds nothing, and a count would double the cost
 * of every pull.
 *
 * Why these numbers never stop a real person: auto-sync pushes 4 s after the
 * last edit, so one device makes at most 150 writes in 10 minutes, and a real
 * session makes far fewer (an edit, a pause, a push).
 * - `perJournal` 400: two devices on one passphrase, both at that ceiling,
 *   is 300. The manual Push button adds a few.
 * - `perIp` 600: four devices behind one home router, each at the ceiling.
 * - `newPerIp` 20 a day: a new journal is a new passphrase. A person sets one
 *   once and changes it rarely. This is the brake on filling the store.
 */
export const SYNC_LIMITS = {
  perJournal: { max: 400, windowMs: 10 * 60_000 },
  perIp: { max: 600, windowMs: 10 * 60_000 },
  newPerIp: { max: 20, windowMs: 24 * 60 * 60_000 },
}
const SLOW_DOWN = 'Too many saves in a short time. Wait a moment and sync again.'

/** The live journal. */
const livePath = (code: string) => `sync/${code}.json`
/**
 * Prefix for this code's history. Note it cannot collide with the live blob:
 * `sync/<code>.json` is not a prefix of `sync/<code>/v…`, and vice versa, so a
 * `list` for either never sees the other.
 */
const histPrefix = (code: string) => `sync/${code}/v`

/** How many previous payloads to keep. */
const KEEP = 3
/**
 * Don't snapshot more often than this. Auto-sync pushes every 4 s of typing, so
 * a version per push would be thousands of near-identical blobs and five blob
 * operations on the hot path. Ten minutes is a real recovery timeline at two
 * operations per push, and the decision needs no extra request: `list` already
 * returns `uploadedAt`.
 */
const SNAPSHOT_EVERY_MS = 10 * 60_000

const ms = (d: Date) => new Date(d).getTime()
/** Newest first. */
const newestFirst = <T extends { uploadedAt: Date }>(b: T[]) =>
  [...b].sort((x, y) => ms(y.uploadedAt) - ms(x.uploadedAt))

/**
 * Copy the current payload into history, then prune to {@link KEEP}.
 *
 * Best-effort on purpose: a failure here must not fail the user's push. Losing
 * one history entry is a worse outcome than losing nothing, and a far better
 * one than refusing to save the journal.
 */
async function archive(code: string): Promise<void> {
  try {
    const hist = newestFirst((await list({ prefix: histPrefix(code) })).blobs)
    if (hist.length && Date.now() - ms(hist[0].uploadedAt) < SNAPSHOT_EVERY_MS) return
    const { blobs: live } = await list({ prefix: livePath(code), limit: 1 })
    if (!live.length) return // first write for this code — nothing to preserve
    await copy(live[0].url, `${histPrefix(code)}${Date.now()}.json`, {
      access: 'public',
      addRandomSuffix: false,
      contentType: 'application/json',
    })
    // The copy above now occupies the newest slot, so keep KEEP-1 of the old.
    const stale = hist.slice(KEEP - 1)
    if (stale.length) await del(stale.map((b) => b.url))
  } catch (e) {
    console.error('bujo/sync: archive failed', e)
  }
}

/**
 * Read a blob's text by pathname, or null when there is none.
 *
 * Still a prefix `list` rather than a `head`, as before. Both paths this is
 * called with are full pathnames ending `.json`, and neither can prefix the
 * other (see {@link histPrefix}), so the match is exact in practice. An
 * equality check on `blobs[0].pathname` was tried and removed: it adds no
 * safety and one failure mode, where a store returning a leading slash would
 * 404 a journal that exists — which reads as data loss.
 */
async function readAt(pathname: string): Promise<string | null> {
  const { blobs } = await list({ prefix: pathname, limit: 1 })
  if (!blobs.length) return null
  // Cache-bust: the blob URL is CDN-backed and we have just overwritten it.
  const r = await fetch(blobs[0].url + `?t=${Date.now()}`)
  return r.text()
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')
  const code = codeFrom(req) as string
  if (!ok(code)) { res.status(400).json({ error: 'invalid code' }); return }

  try {
    if (req.method === 'POST') {
      const payload = req.body?.payload
      if (typeof payload !== 'string') { res.status(400).json({ error: 'bad payload' }); return }
      if (payload.length > MAX_PAYLOAD) { res.status(413).json({ error: 'This journal is too large to sync.' }); return }
      const ip = clientIp(req.headers)
      const { perIp, perJournal, newPerIp } = SYNC_LIMITS
      const wait = Math.max(...await Promise.all([
        take('sync-ip', ip, perIp.max, perIp.windowMs),
        take('sync-journal', code, perJournal.max, perJournal.windowMs),
      ]))
      if (wait) { tooMany(res, wait, SLOW_DOWN); return }
      if (!(await list({ prefix: livePath(code), limit: 1 })).blobs.length) {
        const w = await take('sync-new', ip, newPerIp.max, newPerIp.windowMs)
        if (w) { tooMany(res, w, 'Too many new sync passphrases from this network today. Try again tomorrow.'); return }
      }
      await archive(code)
      await put(livePath(code), payload, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' })
      res.status(200).json({ ok: true })
      return
    }
    if (req.method === 'GET') {
      // `?versions=1` — what can be recovered, newest first. Timestamps only;
      // the payloads are ciphertext and cost a fetch each.
      if (req.query.versions) {
        const hist = newestFirst((await list({ prefix: histPrefix(code) })).blobs)
        res.status(200).json({
          versions: hist.map((b) => ({
            v: Number(b.pathname.slice(histPrefix(code).length, -'.json'.length)),
            savedAt: new Date(b.uploadedAt).toISOString(),
            bytes: b.size,
          })),
        })
        return
      }
      // `?v=<ms>` — one earlier payload, exactly as the live read returns one.
      const v = req.query.v
      const wanted = typeof v === 'string' && /^\d{10,16}$/.test(v)
        ? `${histPrefix(code)}${v}.json`
        : livePath(code)
      const text = await readAt(wanted)
      if (text == null) { res.status(404).json({ error: 'not found' }); return }
      res.status(200).json({ payload: text })
      return
    }
    res.status(405).json({ error: 'method' })
  } catch (e) {
    // The message used to be returned to the caller, which leaked store
    // internals to an unauthenticated endpoint. It goes to the function log.
    console.error('bujo/sync: request failed', e)
    res.status(500).json({ error: 'sync failed' })
  }
}
