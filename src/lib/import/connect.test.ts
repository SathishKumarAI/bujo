import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/oura-week.json'
import googleFixture from './fixtures/google-health-week.json'
import {
  authorizeUrl, challengeOf, docName, fetchWindow, finishReturn, isDue,
  loadConnection, saveConnection, FETCH_EVERY_MIN,
} from './connect'
import { syncProvider } from './sync'
import { providerById } from './providers'
import { captureReturn } from './healthReturn'
import { emptyJournal } from '../storage'
import type { JournalData } from '../types'

const oura = providerById('oura')!
let calls: { url: string; init?: RequestInit }[] = []

function stubFetch(answer: (url: string, init?: RequestInit) => { status: number; body: unknown }) {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    const a = answer(url, init)
    return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'content-type': 'application/json' } })
  })
}

/** The proxy, answering each collection from the fixture. */
const fromFixture = (url: string) => {
  const path = new URL(url, 'https://bujo.test').searchParams.get('path') ?? ''
  const name = path.split('/').pop() as keyof typeof fixture
  return { status: 200, body: fixture[name] ?? { data: [] } }
}

beforeEach(() => {
  calls = []
  localStorage.clear()
  sessionStorage.clear()
  saveConnection('oura', null)
})
afterEach(() => vi.unstubAllGlobals())

describe('the OAuth return', () => {
  it('the code leaves the address bar before anything else can read it', () => {
    const replace = vi.fn()
    captureReturn({ search: '?health=oura&code=abc&state=s1&view=settings', pathname: '/', hash: '' }, { replaceState: replace, state: null })
    expect(replace).toHaveBeenCalledWith(null, '', '/?view=settings')
    expect(sessionStorage.getItem('bujo:health:return')).toContain('"code":"abc"')
  })

  it('a Supabase code, or a health link with no code, is left alone', () => {
    const replace = vi.fn()
    captureReturn({ search: '?code=supabase', pathname: '/', hash: '' }, { replaceState: replace, state: null })
    captureReturn({ search: '?health=oura', pathname: '/', hash: '' }, { replaceState: replace, state: null })
    expect(replace).not.toHaveBeenCalled()
  })

  it('a return for a provider not in the registry is dropped, never exchanged', async () => {
    stubFetch(() => ({ status: 200, body: {} }))
    captureReturn({ search: '?health=whoop&code=abc&state=s', pathname: '/', hash: '' }, { replaceState: () => {}, state: null })
    expect(await finishReturn()).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('a return whose state does not match is never exchanged', async () => {
    stubFetch(() => ({ status: 200, body: { accessToken: 'x' } }))
    await authorizeUrl(oura, 'cid', 'https://bujo.test') // stores state + verifier
    captureReturn({ search: '?health=oura&code=abc&state=forged', pathname: '/', hash: '' }, { replaceState: () => {}, state: null })
    await expect(finishReturn()).rejects.toThrow(/did not start here/)
    expect(calls).toHaveLength(0)
    expect(loadConnection('oura')).toBeNull()
  })

  it('a matching return exchanges the code with the verifier and stores the token outside the journal', async () => {
    const url = new URL(await authorizeUrl(oura, 'cid', location.origin))
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('scope')).toBe('daily workout')
    expect(url.searchParams.get('redirect_uri')).toBe(`${location.origin}/?health=oura`)
    stubFetch(() => ({ status: 200, body: { accessToken: 'at-1', refreshToken: 'rt-1', expiresIn: 86400 } }))
    captureReturn({ search: `?health=oura&code=abc&state=${url.searchParams.get('state')}`, pathname: '/', hash: '' }, { replaceState: () => {}, state: null })
    expect(await finishReturn()).toBe('oura')
    const sent = JSON.parse(String(calls[0].init?.body)) as Record<string, string>
    expect(await challengeOf(sent.verifier)).toBe(url.searchParams.get('code_challenge'))
    expect(JSON.parse(localStorage.getItem('bujo:health:oura')!)).toMatchObject({ accessToken: 'at-1', refreshToken: 'rt-1' })
    expect(localStorage.getItem('bujo:data') ?? '').not.toContain('at-1')
    expect(sessionStorage.getItem('bujo:health:pkce')).toBeNull()
  })

  it('a declined consent says so and stores nothing', async () => {
    captureReturn({ search: '?health=oura&error=access_denied&state=x', pathname: '/', hash: '' }, { replaceState: () => {}, state: null })
    await expect(finishReturn()).rejects.toThrow(/declined/)
    expect(loadConnection('oura')).toBeNull()
  })
})

describe('fetch on open', () => {
  it('the first fetch backfills; later ones re-read the last two days', () => {
    expect(fetchWindow({}, '2026-12-23')).toEqual({ from: '2026-11-23', to: '2026-12-24' })
    expect(fetchWindow({ lastDay: '2026-12-20' }, '2026-12-23')).toEqual({ from: '2026-12-18', to: '2026-12-24' })
  })

  it('opening the app again within the window does not fetch', () => {
    const now = Date.now()
    expect(isDue(null, now)).toBe(false)
    expect(isDue({ accessToken: 'a', expiresAt: now + 1e6 }, now)).toBe(true)
    expect(isDue({ accessToken: 'a', expiresAt: now + 1e6, lastFetchAt: now - 60_000 }, now)).toBe(false)
    expect(isDue({ accessToken: 'a', expiresAt: now + 1e6, lastFetchAt: now - (FETCH_EVERY_MIN + 1) * 60_000 }, now)).toBe(true)
    expect(isDue({ accessToken: 'a', expiresAt: now + 1e6, reconnect: true }, now)).toBe(false)
    // A failed try counts: an outage is not retried on every open.
    expect(isDue({ accessToken: 'a', expiresAt: now + 1e6, lastFetchAt: now - 864e5, lastTryAt: now - 60_000 }, now)).toBe(false)
  })

  it('fetches every collection through our proxy, applies once, and a second open applies nothing', async () => {
    saveConnection('oura', { accessToken: 'at-1', expiresAt: Date.now() + 1e7 })
    stubFetch(fromFixture)
    let journal: JournalData = emptyJournal()
    const apply = vi.fn((r: { plan: { next: JournalData } }) => { journal = r.plan.next })
    await syncProvider('oura', () => journal, apply, '2026-12-23')
    expect(apply).toHaveBeenCalledTimes(1)
    expect(calls.every((c) => c.url.startsWith('/api/health-token?'))).toBe(true)
    expect(calls).toHaveLength(oura.paths.length)
    expect(journal.workouts).toHaveLength(2)
    expect(loadConnection('oura')).toMatchObject({ lastDay: '2026-12-20' })

    await syncProvider('oura', () => journal, apply, '2026-12-23')
    expect(apply).toHaveBeenCalledTimes(1)
    expect(loadConnection('oura')!.status).toBe('Nothing new')
  })

  it('a value typed while the fetch was out is kept, because the journal is read after the network', async () => {
    saveConnection('oura', { accessToken: 'at-1', expiresAt: Date.now() + 1e7 })
    stubFetch(fromFixture)
    const typed = emptyJournal()
    typed.metrics.push({ date: '2026-12-19', sleep: 6 } as (typeof typed.metrics)[number])
    let read = 0
    const apply = vi.fn()
    await syncProvider('oura', () => { read++; return typed }, apply, '2026-12-23')
    expect(read).toBe(1)
    const next = apply.mock.calls[0][0].plan.next as JournalData
    expect(next.metrics.find((m) => m.date === '2026-12-19')!.sleep).toBe(6)
    expect(loadConnection('oura')!.status).toMatch(/1 kept yours/)
  })

  it('a refused token becomes a quiet Connect again, never a throw', async () => {
    saveConnection('oura', { accessToken: 'at-1', expiresAt: Date.now() + 1e7 })
    stubFetch(() => ({ status: 401, body: {} }))
    const apply = vi.fn()
    await expect(syncProvider('oura', () => emptyJournal(), apply, '2026-12-23')).resolves.toBeNull()
    expect(apply).not.toHaveBeenCalled()
    expect(loadConnection('oura')).toMatchObject({ reconnect: true })
  })

  it('a provider outage leaves the journal alone and says so on the row', async () => {
    saveConnection('oura', { accessToken: 'at-1', expiresAt: Date.now() + 1e7 })
    stubFetch(() => ({ status: 503, body: {} }))
    const apply = vi.fn()
    await syncProvider('oura', () => emptyJournal(), apply, '2026-12-23')
    expect(apply).not.toHaveBeenCalled()
    expect(loadConnection('oura')!.status).toMatch(/Could not reach Oura/)
    expect(loadConnection('oura')!.lastFetchAt).toBeUndefined() // the row must not say "fetched just now"
  })

  it('an expired access token is refreshed first, and the new single-use refresh token is kept', async () => {
    saveConnection('oura', { accessToken: 'old', refreshToken: 'rt-old', expiresAt: Date.now() - 1 })
    stubFetch((url, init) => (init?.method === 'POST'
      ? { status: 200, body: { accessToken: 'new', refreshToken: 'rt-new', expiresIn: 86400 } }
      : fromFixture(url)))
    await syncProvider('oura', () => emptyJournal(), () => {}, '2026-12-23')
    expect(JSON.parse(String(calls[0].init?.body))).toMatchObject({ action: 'refresh', refreshToken: 'rt-old' })
    expect((calls[1].init?.headers as Record<string, string>).Authorization).toBe('Bearer new')
    expect(loadConnection('oura')).toMatchObject({ accessToken: 'new', refreshToken: 'rt-new' })
  })
})

describe('google health over the same flow', () => {
  const google = providerById('google-health')!
  const gFixture = (url: string) => {
    const path = new URL(url, 'https://bujo.test').searchParams.get('path') ?? ''
    return { status: 200, body: (googleFixture as Record<string, unknown>)[docName(path)] ?? { data: [] } }
  }
  beforeEach(() => saveConnection('google-health', null))

  it('asks for offline access with consent, or Google sends no refresh token', async () => {
    const url = new URL(await authorizeUrl(google, 'cid', location.origin))
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(url.searchParams.get('access_type')).toBe('offline')
    expect(url.searchParams.get('prompt')).toBe('consent')
    expect(url.searchParams.get('redirect_uri')).toBe(`${location.origin}/?health=google-health`)
    expect(url.searchParams.get('scope')!.split(' ')).toHaveLength(3)
  })

  it('a hyphenated provider id survives the return capture', () => {
    captureReturn({ search: '?health=google-health&code=abc&state=s', pathname: '/', hash: '' }, { replaceState: () => {}, state: null })
    expect(sessionStorage.getItem('bujo:health:return')).toContain('"id":"google-health"')
  })

  it('two data types behind one "dataPoints" segment do not overwrite each other', async () => {
    expect(new Set(google.paths.map(docName)).size).toBe(google.paths.length)
    saveConnection('google-health', { accessToken: 'at-1', expiresAt: Date.now() + 1e7 })
    stubFetch(gFixture)
    let journal: JournalData = emptyJournal()
    await syncProvider('google-health', () => journal, (r) => { journal = r.plan.next }, '2026-12-23')
    expect(calls).toHaveLength(google.paths.length)
    expect(journal.workouts).toHaveLength(2)
    expect(journal.metrics.find((m) => m.date === '2026-12-19')).toMatchObject({ sleep: 7.6, steps: 10450, restingHR: 56 })
  })

  it('a refused refresh says to connect again, and why Google asks weekly', async () => {
    saveConnection('google-health', { accessToken: 'old', refreshToken: 'rt-dead', expiresAt: Date.now() - 1 })
    stubFetch(() => ({ status: 401, body: { error: 'token call refused' } }))
    await syncProvider('google-health', () => emptyJournal(), () => {}, '2026-12-23')
    expect(loadConnection('google-health')).toMatchObject({
      reconnect: true,
      status: 'Connect again (Google asks every 7 days while the app is in testing)',
    })
  })
})
