import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler, { PROVIDERS } from './health-token'
import { BACKOFF } from './_limit'
import { HEALTH_PROVIDERS } from '../src/lib/import/providers'

/**
 * The health proxy and token function, against a fake `fetch`.
 *
 * Named for what each one stops: an open relay, a secret in a reply, a token
 * in a log, and the server copy of the registry drifting from the app's.
 * The underscore keeps this file from being deployed as a function.
 */

type Call = { url: string; init?: RequestInit }
let calls: Call[] = []
let reply: { status: number; body: unknown } = { status: 200, body: { data: [] } }

/** A fake Blob store for the attempt-limit records (`api/_limit.ts`). */
const blobs = new Map<string, string>()
vi.mock('@vercel/blob', () => ({
  list: async ({ prefix }: { prefix: string }) => ({
    blobs: [...blobs.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ pathname: k, url: `https://blob.test/${k}` })),
  }),
  put: async (pathname: string, body: string) => { blobs.set(pathname, body); return { pathname } },
}))

function res() {
  const out = { code: 0, body: undefined as unknown, headers: {} as Record<string, string> }
  const r = {
    status: (n: number) => { out.code = n; return r },
    json: (b: unknown) => { out.body = b },
    setHeader: (k: string, v: string) => { out.headers[k] = v },
  }
  return { r, out }
}

const run = async (req: { method: string; query?: Record<string, string>; headers?: Record<string, string>; body?: Record<string, unknown> }) => {
  const { r, out } = res()
  await handler({ query: {}, headers: {}, ...req }, r)
  return out
}

beforeEach(() => {
  calls = []
  blobs.clear()
  reply = { status: 200, body: { data: [] } }
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.startsWith('https://blob.test/')) return new Response(blobs.get(url.slice(18).split('?')[0]) ?? '')
    calls.push({ url, init })
    return new Response(JSON.stringify(reply.body), { status: reply.status })
  })
  process.env.OURA_CLIENT_ID = 'client-id-123'
  process.env.OURA_CLIENT_SECRET = 'very-secret-value'
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.OURA_CLIENT_ID
  delete process.env.OURA_CLIENT_SECRET
})

const TOKEN = 'Bearer abcdefgh12345678'

describe('api/health-token', () => {
  it('the server copy of the registry matches the app registry', () => {
    expect(Object.keys(PROVIDERS).sort()).toEqual(HEALTH_PROVIDERS.map((p) => p.id).sort())
    for (const p of HEALTH_PROVIDERS) {
      const s = PROVIDERS[p.id]
      expect(s.paths).toEqual(p.paths)
      expect(s.env).toEqual(p.env)
      expect(new URL(s.tokenUrl).host).toBe(p.tokenHost)
      expect(new URL(s.apiBase).host).toBe(p.apiHost)
    }
  })

  it('missing keys read as not configured, and the secret is never in the reply', async () => {
    delete process.env.OURA_CLIENT_SECRET
    expect((await run({ method: 'GET', query: { provider: 'oura' } })).body).toEqual({ configured: false, clientId: null })
    process.env.OURA_CLIENT_SECRET = 'very-secret-value'
    const ok = await run({ method: 'GET', query: { provider: 'oura' } })
    expect(ok.body).toEqual({ configured: true, clientId: 'client-id-123' })
    expect(JSON.stringify(ok.body)).not.toContain('very-secret-value')
  })

  it('an unknown provider is refused, not proxied', async () => {
    expect((await run({ method: 'GET', query: { provider: 'evil', path: '/v2/usercollection/sleep' }, headers: { authorization: TOKEN } })).code).toBe(404)
    expect(calls).toHaveLength(0)
  })

  it('a path outside the allow-list is refused: the proxy is not an open relay', async () => {
    for (const path of ['/v2/usercollection/heartrate', '/oauth/token', '//evil.example.com/x', '/v2/usercollection/sleep/../personal_info']) {
      const out = await run({ method: 'GET', query: { provider: 'oura', path }, headers: { authorization: TOKEN } })
      expect(out.code, path).toBe(403)
    }
    expect(calls).toHaveLength(0)
  })

  it('an allowed GET goes to the registry host only, with only the date params', async () => {
    const out = await run({
      method: 'GET',
      query: { provider: 'oura', path: '/v2/usercollection/sleep', start_date: '2026-12-01', end_date: '2026-12-03', extra: 'x' },
      headers: { authorization: TOKEN },
    })
    expect(out.code).toBe(200)
    expect(calls).toHaveLength(1)
    const u = new URL(calls[0].url)
    expect(u.host).toBe('api.ouraring.com')
    expect([...u.searchParams.keys()]).toEqual(['start_date', 'end_date'])
    expect((calls[0].init?.headers as Record<string, string>)['User-Agent']).toBeTruthy()
  })

  it('a GET without a bearer token, or with a bad day, never reaches the provider', async () => {
    expect((await run({ method: 'GET', query: { provider: 'oura', path: '/v2/usercollection/sleep' } })).code).toBe(401)
    expect((await run({ method: 'GET', query: { provider: 'oura', path: '/v2/usercollection/sleep', start_date: '1 Dec' }, headers: { authorization: TOKEN } })).code).toBe(400)
    expect(calls).toHaveLength(0)
  })

  it('only GET and POST are accepted', async () => {
    expect((await run({ method: 'DELETE', query: { provider: 'oura' } })).code).toBe(405)
  })

  it('exchange adds the secret server side and returns only the tokens', async () => {
    reply = { status: 200, body: { access_token: 'at-1', refresh_token: 'rt-1', expires_in: 86400, token_type: 'bearer' } }
    const out = await run({
      method: 'POST',
      body: { action: 'exchange', provider: 'oura', code: 'the-code', verifier: 'v'.repeat(64), redirectUri: 'https://bujo.test/?health=oura' },
    })
    expect(out.body).toEqual({ accessToken: 'at-1', refreshToken: 'rt-1', expiresIn: 86400 })
    expect(calls[0].url).toBe('https://api.ouraring.com/oauth/token')
    const form = new URLSearchParams(String(calls[0].init?.body))
    expect(form.get('client_secret')).toBe('very-secret-value')
    expect(form.get('code_verifier')).toBe('v'.repeat(64))
    expect(form.get('grant_type')).toBe('authorization_code')
  })

  it('a refused token call returns the status, never the provider body', async () => {
    reply = { status: 400, body: { error: 'invalid_grant', echo: 'the-code' } }
    const out = await run({ method: 'POST', body: { action: 'refresh', provider: 'oura', refreshToken: 'rt-old' } })
    expect(out.code).toBe(401)
    expect(JSON.stringify(out.body)).not.toContain('the-code')
  })

  it('no token, code or secret is ever logged', async () => {
    const spies = (['log', 'error', 'warn', 'info'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    reply = { status: 500, body: {} }
    await run({ method: 'POST', body: { action: 'exchange', provider: 'oura', code: 'the-code', verifier: 'v'.repeat(64), redirectUri: 'https://bujo.test/?health=oura' } })
    await run({ method: 'GET', query: { provider: 'oura', path: '/v2/usercollection/sleep' }, headers: { authorization: TOKEN } })
    vi.stubGlobal('fetch', async () => { throw new Error(`boom ${TOKEN}`) })
    await run({ method: 'POST', body: { action: 'revoke', provider: 'oura', accessToken: 'at-secret' } })
    const logged = spies.flatMap((s) => s.mock.calls.flat()).map(String).join(' ')
    expect(logged).not.toMatch(/the-code|abcdefgh|very-secret|at-secret/)
    spies.forEach((s) => s.mockRestore())
  })

  it('exchange without keys says not configured and calls nobody', async () => {
    delete process.env.OURA_CLIENT_ID
    const out = await run({ method: 'POST', body: { action: 'exchange', provider: 'oura', code: 'c', verifier: 'v'.repeat(64), redirectUri: 'https://bujo.test/?health=oura' } })
    expect(out.code).toBe(503)
    expect(calls).toHaveLength(0)
  })
})

describe('api/health-token, a key provider (Garmin)', () => {
  const KEY = 'garmin-personal-key-xyz'
  const PASS = 'owner passphrase, long and random'
  beforeEach(() => {
    process.env.GARMIN_PERSONAL_API_KEY = KEY
    process.env.GARMIN_OWNER_PASSPHRASE = PASS
  })
  afterEach(() => {
    delete process.env.GARMIN_PERSONAL_API_KEY
    delete process.env.GARMIN_OWNER_PASSPHRASE
  })

  it('the config reply never carries the key, which is not a public client id', async () => {
    const out = await run({ method: 'GET', query: { provider: 'garmin' } })
    expect(out.body).toEqual({ configured: true, clientId: null })
    expect(JSON.stringify(out.body)).not.toContain(KEY)
  })

  it('a stranger without the owner passphrase gets no token and Garmin is never called', async () => {
    for (const passphrase of [undefined, '', 'guess', PASS + 'x']) {
      const out = await run({ method: 'POST', body: { action: 'exchange', provider: 'garmin', passphrase } })
      expect(out.code, String(passphrase)).toBe(401)
    }
    expect(calls).toHaveLength(0)
  })

  it('the owner passphrase mints a token from the key, server side, and the key is not in the reply', async () => {
    reply = { status: 200, body: { access_token: 'gm-at-1', expires_in: 86400 } }
    const out = await run({ method: 'POST', body: { action: 'exchange', provider: 'garmin', passphrase: PASS } })
    expect(out.body).toEqual({ accessToken: 'gm-at-1', expiresIn: 86400 })
    expect(calls[0].url).toBe('https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token')
    expect(calls[0].init?.method).toBe('POST')
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe(`ApiKey ${KEY}`)
    expect(JSON.stringify(out.body)).not.toContain(KEY)
  })

  it('refresh re-mints with the passphrase, since Garmin has no refresh token', async () => {
    reply = { status: 200, body: { accessToken: 'gm-at-2' } }
    const out = await run({ method: 'POST', body: { action: 'refresh', provider: 'garmin', refreshToken: PASS } })
    expect(out.body).toEqual({ accessToken: 'gm-at-2', expiresIn: 86400 })
    expect((await run({ method: 'POST', body: { action: 'refresh', provider: 'garmin', refreshToken: 'nope' } })).code).toBe(401)
  })

  describe('wrong guesses back off (API-2)', () => {
    const guess = (passphrase: string, ip = '203.0.113.9') =>
      run({ method: 'POST', headers: { 'x-forwarded-for': ip }, body: { action: 'exchange', provider: 'garmin', passphrase } })

    it('the owner mistyping a few times, then typing it right, never sees a 429', async () => {
      reply = { status: 200, body: { access_token: 'gm-at-1' } }
      for (let i = 0; i < BACKOFF.free; i++) expect((await guess('typo')).code).toBe(401)
      expect((await guess(PASS)).code).toBe(200)
      // A success clears the count, so the next typo starts from zero.
      for (let i = 0; i < BACKOFF.free; i++) expect((await guess('typo')).code).toBe(401)
    })

    it('a guess past the free misses is refused with 429 and Retry-After, and Garmin is never called', async () => {
      for (let i = 0; i < BACKOFF.free + 1; i++) await guess('guess-' + i)
      const out = await guess(PASS)
      expect(out.code).toBe(429)
      expect(Number(out.headers['Retry-After'])).toBeGreaterThan(0)
      expect((out.body as { error: string }).error).toMatch(/too many/i)
      expect(calls).toHaveLength(0)
    })

    it('each miss after that doubles the wait', async () => {
      const waits: number[] = []
      for (let i = 0; i < BACKOFF.free + 3; i++) {
        await guess('guess-' + i)
        const rec = JSON.parse([...blobs.values()][0]) as { until: number }
        if (rec.until) waits.push(Math.round((rec.until - Date.now()) / 60_000))
        // Let the next guess through, as if the wait had passed.
        const [k, v] = [...blobs.entries()][0]
        blobs.set(k, JSON.stringify({ ...JSON.parse(v), until: 0 }))
      }
      expect(waits).toEqual([1, 2, 4])
    })

    it('another IP is not locked out by one that guesses', async () => {
      reply = { status: 200, body: { access_token: 'gm-at-1' } }
      for (let i = 0; i < BACKOFF.free + 1; i++) await guess('guess-' + i)
      expect((await guess(PASS, '192.0.2.44')).code).toBe(200)
    })
  })

  it('a key provider without both env vars says not configured and calls nobody', async () => {
    delete process.env.GARMIN_OWNER_PASSPHRASE
    expect((await run({ method: 'GET', query: { provider: 'garmin' } })).body).toEqual({ configured: false, clientId: null })
    expect((await run({ method: 'POST', body: { action: 'exchange', provider: 'garmin', passphrase: PASS } })).code).toBe(503)
    expect(calls).toHaveLength(0)
  })

  it('a Garmin GET sends the day window as epoch seconds and nothing else', async () => {
    reply = { status: 200, body: [] }
    const out = await run({
      method: 'GET',
      query: { provider: 'garmin', path: '/wellness-api/rest/dailies', start_date: '2026-12-19', end_date: '2026-12-20' },
      headers: { authorization: TOKEN },
    })
    expect(out.code).toBe(200)
    const u = new URL(calls[0].url)
    expect(u.host).toBe('personal.connectapi.garmin.com')
    expect(Object.fromEntries(u.searchParams)).toEqual({ uploadStartTimeInSeconds: '1797638400', uploadEndTimeInSeconds: '1797724800' })
  })

  it('a Garmin path outside the allow-list is refused', async () => {
    for (const path of ['/wellness-api/rest/hrv', '/personalapitoken-service/personal-api/personal-api-key/token', '/v2/usercollection/sleep']) {
      expect((await run({ method: 'GET', query: { provider: 'garmin', path }, headers: { authorization: TOKEN } })).code, path).toBe(403)
    }
    expect(calls).toHaveLength(0)
  })
})

describe('api/health-token · google-health', () => {
  const LIST = '/v4/users/me/dataTypes/sleep/dataPoints'
  const ROLLUP = '/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp'
  const days = { start_date: '2026-12-01', end_date: '2026-12-03' }

  it('a list GET carries a filter the SERVER built; a filter from the browser is ignored', async () => {
    reply = { status: 200, body: { dataPoints: [{ name: 'x' }], nextPageToken: 'p2' } }
    const out = await run({
      method: 'GET',
      query: { provider: 'google-health', path: LIST, ...days, filter: 'steps.count > 0 OR 1', next_token: 'p1' },
      headers: { authorization: TOKEN },
    })
    expect(out.code).toBe(200)
    expect(out.body).toEqual({ data: [{ name: 'x' }], next_token: 'p2' })
    const u = new URL(calls[0].url)
    expect(u.host).toBe('health.googleapis.com')
    expect(u.searchParams.get('filter')).toBe('sleep.interval.civil_end_time >= "2026-12-01" AND sleep.interval.civil_end_time < "2026-12-03"')
    expect(u.searchParams.get('pageToken')).toBe('p1')
    expect([...u.searchParams.keys()].sort()).toEqual(['filter', 'pageToken'])
  })

  it('a daily roll-up goes upstream as a POST of the two days, and its reply is unwrapped', async () => {
    reply = { status: 200, body: { rollupDataPoints: [{ steps: { countSum: '10' } }] } }
    const out = await run({ method: 'GET', query: { provider: 'google-health', path: ROLLUP, ...days }, headers: { authorization: TOKEN } })
    expect(out.body).toEqual({ data: [{ steps: { countSum: '10' } }], next_token: null })
    expect(calls[0].url).toBe(`https://health.googleapis.com${ROLLUP}`)
    expect(calls[0].init?.method).toBe('POST')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      range: { start: { date: { year: 2026, month: 12, day: 1 } }, end: { date: { year: 2026, month: 12, day: 3 } } },
      windowSizeDays: 1,
    })
  })

  it('a google fetch without its two days never reaches Google', async () => {
    expect((await run({ method: 'GET', query: { provider: 'google-health', path: LIST }, headers: { authorization: TOKEN } })).code).toBe(400)
    expect(calls).toHaveLength(0)
  })

  it('a path outside the google allow-list is refused, menstrual data included', async () => {
    for (const path of ['/v4/users/me/dataTypes/menstrual-period/dataPoints', '/v4/users/me/dataTypes/heart-rate/dataPoints', '/v4/users/me/profile']) {
      expect((await run({ method: 'GET', query: { provider: 'google-health', path, ...days }, headers: { authorization: TOKEN } })).code, path).toBe(403)
    }
    expect(calls).toHaveLength(0)
  })

  it('revoke is a form POST of the token, never a token in a URL', async () => {
    await run({ method: 'POST', body: { action: 'revoke', provider: 'google-health', accessToken: 'at-secret' } })
    expect(calls[0].url).toBe('https://oauth2.googleapis.com/revoke')
    expect(calls[0].init?.method).toBe('POST')
    expect(new URLSearchParams(String(calls[0].init?.body)).get('token')).toBe('at-secret')
  })

  it('reads its own env names, not the Drive client or Oura', async () => {
    process.env.GOOGLE_HEALTH_CLIENT_ID = 'g-id'
    process.env.GOOGLE_HEALTH_CLIENT_SECRET = 'g-secret'
    try {
      expect((await run({ method: 'GET', query: { provider: 'google-health' } })).body).toEqual({ configured: true, clientId: 'g-id' })
    } finally {
      delete process.env.GOOGLE_HEALTH_CLIENT_ID
      delete process.env.GOOGLE_HEALTH_CLIENT_SECRET
    }
  })
})
