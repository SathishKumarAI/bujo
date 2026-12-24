// Make .env for the self-host Docker stack: random secrets, any OS.
//   node scripts/selfhost-secrets.mjs
// Refuses to replace an existing .env (flag 'wx'), so a second run can never
// change a password the database already holds. Prints no secret value.
// Owns: .env creation. Does not own: the stack (docker-compose.yml) or the
// owner account (selfhost-create-user.mjs).
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { signJwt } from './selfhost-jwt.mjs'

const target = fileURLToPath(new URL('../.env', import.meta.url))
const hex = (n) => randomBytes(n).toString('hex')
const secret = hex(48)
const API = 'https://127.0.0.1:8443'

// Public by design: role web_anon has no grants at all. It only fills the
// `apikey` header supabase-js insists on. Ten years, because it is baked into the build.
const now = Math.floor(Date.now() / 1000)
const anonKey = signJwt({ role: 'web_anon', iss: 'bujo-selfhost', iat: now, exp: now + 10 * 365 * 86400 }, secret)

const lines = [
  '# Written by scripts/selfhost-secrets.mjs. Gitignored. Never commit or share this file.',
  '# Back it up with your password manager: a new .env cannot open an old database volume.',
  `POSTGRES_PASSWORD=${hex(24)}`,
  `AUTHENTICATOR_PASSWORD=${hex(24)}`,
  `AUTH_DB_PASSWORD=${hex(24)}`,
  `PGRST_JWT_SECRET=${secret}`,
  `BUJO_API_ORIGIN=${API}`,
  `VITE_SUPABASE_URL=${API}`,
  `VITE_SUPABASE_ANON_KEY=${anonKey}`,
  'VITE_AUTH_PASSWORD=1',
  '',
]

try {
  writeFileSync(target, lines.join('\n'), { flag: 'wx', mode: 0o600 })
} catch (e) {
  if (e.code === 'EEXIST') {
    console.error('.env already exists. Nothing was changed.\nTo start over, move it away yourself (and `docker compose down -v` if the stack ran before).')
    process.exit(1)
  }
  throw e
}
console.log('Wrote .env with new random secrets. Next: docker compose up -d')
