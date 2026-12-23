import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler, { PROVIDERS } from './health-token'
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
  reply = { status: 200, body: { data: [] } }
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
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
