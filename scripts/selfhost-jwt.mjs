// HS256 JWT signing for the self-host scripts, with node:crypto only.
// Owns: signJwt. Does not own: reading .env (selfhost-create-user.mjs), making
// secrets (selfhost-secrets.mjs). Tested by src/lib/selfHostJwt.test.ts.
import { createHmac } from 'node:crypto'

const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')

/** Sign `claims` with `secret`. The secret must be 32+ characters, as PostgREST requires. */
export function signJwt(claims, secret) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('The JWT secret must be at least 32 characters.')
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}
