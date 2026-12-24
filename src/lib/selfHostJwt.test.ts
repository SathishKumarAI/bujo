import { describe, expect, it } from 'vitest'
import { signJwt } from '../../scripts/selfhost-jwt.mjs'

/** The token PostgREST and gotrue check is only as good as this signature. */
describe('selfhost signJwt', () => {
  const secret = 'a'.repeat(40)
  const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))

  it('writes an HS256 header and the claims it was given', () => {
    const [h, c] = signJwt({ role: 'web_anon', exp: 9 }, secret).split('.')
    expect(decode(h)).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(decode(c)).toEqual({ role: 'web_anon', exp: 9 })
  })

  it('signs header.payload with HMAC-SHA256 of the secret', async () => {
    const [h, c, sig] = signJwt({ role: 'service_role' }, secret).split('.')
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const want = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${h}.${c}`)))
    expect(sig).toBe(btoa(String.fromCharCode(...want)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''))
  })

  it('refuses a secret PostgREST would refuse', () => {
    expect(() => signJwt({ role: 'x' }, 'short')).toThrow(/32 characters/)
  })
})
