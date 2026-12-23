import { afterEach, describe, expect, it, beforeEach, vi } from 'vitest'
import { eraseDevice, wipeableKeys, wipeSummary } from './wipe'
import { loadConnection, saveConnection, REVOKE_TIMEOUT_MS } from './import/connect'

/**
 * COD-299. "Erase everything and start fresh?" told the user it deletes every
 * entry, habit, workout "and every photo and memory on this device. It cannot
 * be undone." It called `replaceAll(emptyJournal())`, which rewrites ONE key.
 *
 * There was no `localStorage.clear()` and no `indexedDB.deleteDatabase()`
 * anywhere in the application — every occurrence of either was in a test file.
 * So a wiped device still held the plaintext sync passphrase, the Supabase
 * access and refresh tokens, every progress photo, a live handle to the user's
 * sync folder, and 30 days of their own food searches.
 *
 * `cyclePrivacy.ts` already names the rule: *a dialog that overstates what it
 * destroys is the same defect as one that understates it.* This is the
 * dangerous direction — someone hands over a laptop believing it is clean.
 */
beforeEach(() => localStorage.clear())

const seed = () => {
  localStorage.setItem('bujo:data', '{"entries":[]}')
  localStorage.setItem('bujo:sync', 'correct-horse-battery')      // the passphrase, plaintext
  localStorage.setItem('bujo:sync.enc', '{"v":2}')
  localStorage.setItem('sb-abc123-auth-token', '{"refresh_token":"r"}') // the session
  localStorage.setItem('bujo:device-id', 'uuid')
  localStorage.setItem('bujo:food-cache', '{"pizza":1}')          // a search log
  localStorage.setItem('bujo.ui.cycle.group', 'x')
  localStorage.setItem('bujo:mindset-spotlight:2026-10-09', '1')
  localStorage.setItem('bujo:onboarded', '1')
}

describe('erasing this device', () => {
  it('removes the credentials the old erase left behind', async () => {
    seed()
    await eraseDevice()
    // The three that mattered, named individually rather than by a count: a
    // count passes while the one key you care about survives.
    expect(localStorage.getItem('bujo:sync'), 'the plaintext sync passphrase').toBeNull()
    expect(localStorage.getItem('bujo:sync.enc'), 'the sealed passphrase').toBeNull()
    expect(localStorage.getItem('sb-abc123-auth-token'), 'the Supabase session').toBeNull()
  })

  it('removes the journal, the caches and the per-day flags too', async () => {
    seed()
    await eraseDevice()
    for (const k of ['bujo:data', 'bujo:device-id', 'bujo:food-cache', 'bujo.ui.cycle.group', 'bujo:mindset-spotlight:2026-10-09']) {
      expect(localStorage.getItem(k), k).toBeNull()
    }
  })

  /**
   * The sweep is by PREFIX, not by a hand-written list, because a list resolved
   * against another source is the most repeated mistake in this repo. This is
   * the property that buys: a key invented tomorrow is covered today.
   */
  it('covers a key that did not exist when this was written', async () => {
    localStorage.setItem('bujo:some-future-key', 'x')
    localStorage.setItem('bujo.ui.a.brand.new.fold', '1')
    localStorage.setItem('sb-otherproject-auth-token', 'y')
    await eraseDevice()
    expect(localStorage.getItem('bujo:some-future-key')).toBeNull()
    expect(localStorage.getItem('bujo.ui.a.brand.new.fold')).toBeNull()
    expect(localStorage.getItem('sb-otherproject-auth-token')).toBeNull()
  })

  it('keeps bujo:onboarded, because "erase my data" is not "send me to the start screen"', async () => {
    seed()
    await eraseDevice()
    // The dialog's sibling button exists to re-run that choice. Erasing this
    // would silently do the sibling's job and drop someone into onboarding.
    expect(localStorage.getItem('bujo:onboarded')).toBe('1')
  })

  it('leaves nothing of ours behind that is not deliberately kept', async () => {
    seed()
    await eraseDevice()
    expect(wipeableKeys()).toEqual([])
    expect(Object.keys(localStorage).sort()).toEqual(['bujo:onboarded'])
  })

  it('does not touch another origin-sharing app\'s keys', async () => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem('unrelated-app:state', '1')
    seed()
    await eraseDevice()
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(localStorage.getItem('unrelated-app:state')).toBe('1')
  })

  it('reports what it actually removed instead of asserting success', async () => {
    seed()
    const r = await eraseDevice()
    expect(r.keys).toContain('bujo:sync')
    expect(r.signedOut, 'a Supabase session was among the keys').toBe(true)
    expect(r.keys).not.toContain('bujo:onboarded')
    // jsdom has no indexedDB, so the databases could not be deleted here — and
    // the report says so rather than claiming they were. That honesty is the
    // reason this returns a report at all.
    expect(r.databases).toEqual([])
  })

  it('tells the user when a database could not be deleted, and why', async () => {
    seed()
    const r = await eraseDevice()
    const msg = wipeSummary(r)
    expect(msg).toMatch(/Removed \d+ stored items/)
    expect(msg).toMatch(/your signed-in session/)
    // A blocked database means another tab holds it open. Saying so beats a
    // silent partial wipe on the one screen where "it cannot be undone" was
    // just promised.
    expect(msg).toMatch(/Close any other tab/)
    expect(msg).not.toMatch(/every photo/)
  })

  it('deletes the saved backup folder handle too', async () => {
    const asked: string[] = []
    vi.stubGlobal('indexedDB', {
      deleteDatabase: (name: string) => {
        asked.push(name)
        const req: { onsuccess?: () => void } = {}
        setTimeout(() => req.onsuccess?.(), 0)
        return req
      },
    })
    try {
      const r = await eraseDevice()
      expect(asked).toContain('bujo-backup-folder')
      expect(r.databases).toContain('bujo-backup-folder')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('is safe to run twice', async () => {
    seed()
    await eraseDevice()
    const second = await eraseDevice()
    expect(second.keys).toEqual([])
    expect(second.signedOut).toBe(false)
  })
})

/**
 * DATA-5. Deleting a health token on this device left any copy of it working
 * at the provider. The erase now asks each provider to revoke first, and it
 * must never wait long for that or fail because of it.
 */
describe('erasing revokes health grants first', () => {
  const OURA_AT = 'oura-access-SECRET-1'
  const GOOGLE_AT = 'google-access-SECRET-2'
  const GARMIN_AT = 'garmin-token-SECRET-3'
  const future = () => Date.now() + 1e7
  let posts: Record<string, string>[] = []

  beforeEach(() => {
    posts = []
    saveConnection('oura', { accessToken: OURA_AT, refreshToken: 'oura-refresh-SECRET', expiresAt: future() })
    saveConnection('google-health', { accessToken: GOOGLE_AT, refreshToken: 'google-refresh-SECRET', expiresAt: future() })
    saveConnection('garmin', { accessToken: GARMIN_AT, refreshToken: 'garmin-passphrase-SECRET', expiresAt: future() })
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks() })

  /** Our function: records each POST, answers per request. */
  const stub = (answer: (body: Record<string, string>) => Promise<Response>) =>
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, string>
      posts.push(body)
      return answer(body)
    }))
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })

  /** Every string a person or a log could see. A token in any of them is the bug. */
  const assertNoToken = (texts: string[]) => {
    for (const t of texts) for (const secret of [OURA_AT, GOOGLE_AT, GARMIN_AT, 'SECRET']) expect(t).not.toContain(secret)
  }

  it('posts one revoke per OAuth provider with a token, and none for a key provider', async () => {
    stub(async () => json({ revoked: true }))
    const r = await eraseDevice()
    expect(posts.map((p) => `${p.action}:${p.provider}`).sort()).toEqual(['revoke:google-health', 'revoke:oura'])
    expect(posts.find((p) => p.provider === 'oura')?.accessToken).toBe(OURA_AT)
    expect(r.health.map((h) => [h.id, h.revoked])).toEqual([['oura', true], ['garmin', false], ['google-health', true]])
    const msg = wipeSummary(r)
    expect(msg).toContain('Disconnected Oura.')
    expect(msg).toContain('Disconnected Google Health.')
    expect(msg).toContain('Garmin access stays until you delete the key in Garmin Connect on the web, Settings, Personal API key.')
    assertNoToken([msg])
  })

  it('an expired token is refreshed first, so the revoke uses a live one', async () => {
    saveConnection('oura', { accessToken: 'stale', refreshToken: 'oura-refresh-SECRET', expiresAt: 0 })
    stub(async (b) => json(b.action === 'refresh' ? { accessToken: 'fresh-at', expiresIn: 3600 } : { revoked: true }))
    await eraseDevice()
    expect(posts.find((p) => p.action === 'revoke' && p.provider === 'oura')?.accessToken).toBe('fresh-at')
  })

  it('a refused or failed revoke still erases, and says where to finish by hand', async () => {
    const errors = vi.spyOn(console, 'error')
    const warns = vi.spyOn(console, 'warn')
    const logs = vi.spyOn(console, 'log')
    stub(async (b) => {
      if (b.provider === 'oura') return json({ error: 'provider unreachable' }, 502)
      throw new TypeError(`Failed to fetch ${GOOGLE_AT}`) // an error that carries the token
    })
    localStorage.setItem('bujo:data', '{"entries":[]}')
    const r = await eraseDevice()
    expect(localStorage.getItem('bujo:data')).toBeNull()
    expect(localStorage.getItem('bujo:health:oura')).toBeNull()
    expect(localStorage.getItem('bujo:health:google-health')).toBeNull()
    expect(loadConnection('oura')).toBeNull()
    const msg = wipeSummary(r)
    expect(msg).toContain('Could not reach Oura: disconnect it in the Oura app, Settings, App integrations.')
    expect(msg).toContain('Could not reach Google Health: disconnect it in myaccount.google.com/connections.')
    const logged = [...errors.mock.calls, ...warns.mock.calls, ...logs.mock.calls].map((c) => c.map(String).join(' '))
    assertNoToken([msg, ...r.health.map((h) => JSON.stringify(h)), ...logged])
  })

  it('a provider that never answers costs the timeout, not the erase', async () => {
    vi.useFakeTimers()
    stub(() => new Promise<Response>(() => {})) // hangs forever
    const done = eraseDevice()
    await vi.advanceTimersByTimeAsync(REVOKE_TIMEOUT_MS + 10)
    vi.useRealTimers()
    const r = await done
    expect(r.health.filter((h) => h.revoked)).toEqual([])
    expect(loadConnection('google-health')).toBeNull()
    expect(wipeSummary(r)).toContain('Could not reach Oura')
  })

  it('a refresh that answers after the timeout does not write a token back', async () => {
    saveConnection('oura', { accessToken: 'stale', refreshToken: 'oura-refresh-SECRET', expiresAt: 0 })
    vi.useFakeTimers()
    stub((b) => b.action === 'refresh'
      ? new Promise<Response>((resolve) => setTimeout(() => resolve(json({ accessToken: 'late-at', expiresIn: 3600 })), REVOKE_TIMEOUT_MS * 2))
      : Promise.resolve(json({ revoked: true })))
    const done = eraseDevice()
    await vi.advanceTimersByTimeAsync(REVOKE_TIMEOUT_MS * 3)
    vi.useRealTimers()
    await done
    expect(loadConnection('oura')).toBeNull()
    expect(localStorage.getItem('bujo:health:oura')).toBeNull()
  })

  it('counts the health keys it removed, and clears a half-finished sign-in', async () => {
    sessionStorage.setItem('bujo:health:pkce', '{"verifier":"v"}')
    stub(async () => json({ revoked: true }))
    const r = await eraseDevice()
    expect(r.keys).toEqual(['bujo:health:garmin', 'bujo:health:google-health', 'bujo:health:oura'])
    expect(sessionStorage.getItem('bujo:health:pkce')).toBeNull()
  })
})
