// Create the one account of the self-host stack, any OS.
//   node scripts/selfhost-create-user.mjs [email]
// Needs the stack running (docker compose up -d) and .env from selfhost-secrets.mjs.
// The password is typed at a hidden prompt, twice. It is never an argument, never
// logged and never written to a file. A pipe is refused on purpose.
// Talks to the auth service on 127.0.0.1:9999 (api-proxy answers 404 for /admin).
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { signJwt } from './selfhost-jwt.mjs'

const AUTH = process.env.BUJO_AUTH_URL ?? 'http://127.0.0.1:9999'
const MIN = 12 // keep equal to GOTRUE_PASSWORD_MIN_LENGTH in docker-compose.yml

function secretFromEnvFile() {
  const file = fileURLToPath(new URL('../.env', import.meta.url))
  let text
  try { text = readFileSync(file, 'utf8') } catch { fail('No .env here. Run: node scripts/selfhost-secrets.mjs') }
  const m = text.match(/^PGRST_JWT_SECRET=(.+)$/m)
  if (!m) fail('.env has no PGRST_JWT_SECRET.')
  return m[1].trim()
}

function fail(msg) { console.error(msg); process.exit(1) }

/** Read a line without echo. Raw mode, so Backspace and Ctrl+C are ours to handle. */
function askHidden(label) {
  return new Promise((resolve) => {
    process.stdout.write(label)
    const { stdin } = process
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let value = ''
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData)
          process.stdout.write('\n')
          return resolve(value)
        }
        if (ch === '\u0003') { stdin.setRawMode(false); process.stdout.write('\n'); process.exit(130) }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1)
        else if (ch >= ' ') value += ch
      }
    }
    stdin.on('data', onData)
  })
}

if (!process.stdin.isTTY) fail('Run this in a terminal. The password is typed at a prompt, not piped.')

let email = process.argv[2]
if (!email) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  email = (await rl.question('Email (your sign-in name): ')).trim()
  rl.close()
}
if (!/^[^@\s]+@[^@\s]+$/.test(email)) fail('That does not look like an email address.')

const password = await askHidden(`Password (${MIN}+ characters): `)
if (password.length < MIN) fail(`The password needs at least ${MIN} characters.`)
if (password !== await askHidden('Password again: ')) fail('The two passwords differ. Nothing was created.')

const now = Math.floor(Date.now() / 1000)
const admin = signJwt({ role: 'service_role', aud: 'authenticated', iat: now, exp: now + 60 }, secretFromEnvFile())

let res
try {
  res = await fetch(`${AUTH}/admin/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin}` },
    body: JSON.stringify({ email, password, email_confirm: true }),
  })
} catch {
  fail(`Cannot reach the auth service at ${AUTH}. Is the stack up? Try: docker compose ps`)
}
if (res.ok) console.log(`Created ${email}. Build the app, then sign in under Settings.`)
else {
  const body = await res.json().catch(() => ({}))
  // The server message never holds the password. 422 is "already registered".
  fail(`Failed (${res.status}): ${body.msg ?? body.message ?? 'no detail'}`)
}
