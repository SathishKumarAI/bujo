# Self-host with a local login

One person runs the whole stack on their own machine. They sign in with an email and a
password. No Google and no Supabase cloud. Works on Windows, macOS and Linux through Docker.

Device encryption (the passcode) is separate and does not change. The login only decides who
may sync a journal to this server. See `docs/hosting/self-host-docker.mdx` for the plain
nginx build and `docs/security/postgrest-hardening.md` for the API tier.

## What runs

| Service | Image | Job | Reachable at |
|---|---|---|---|
| `web` | `bujo:latest` (built here) | The app | `http://127.0.0.1:8080` |
| `db` | `postgres:16-alpine` | Journals and users | `127.0.0.1:5432` |
| `auth` | `supabase/gotrue:v2.200.0` | Sign-in, makes the tokens | `127.0.0.1:9999` (the create-user script only) |
| `api` | `postgrest/postgrest:v12.2.3` | Reads and writes the journal | inside Docker only |
| `api-proxy` | `nginx:1.30-alpine` | TLS, `/auth/v1/`, `/rest/v1/`, rate limit | `https://127.0.0.1:8443` |
| `adminer` | `adminer:4` | Database browser | `http://127.0.0.1:8081` |

Every port binds to `127.0.0.1`. Nothing is on your network.

## Set up

Run every command in a terminal, in the folder of this repository.

| Step | Windows | macOS | Linux |
|---|---|---|---|
| 1. Install Docker | Docker Desktop | Docker Desktop | Docker Engine and the compose plugin |
| 2. Install Node 24 | nodejs.org installer | nodejs.org installer | your package manager, or mise |
| 3. Install mkcert | `winget install FiloSottile.mkcert` | `brew install mkcert` | your package manager, see mkcert docs |
| 4. Make secrets | `node scripts/selfhost-secrets.mjs` | same | same |
| 5. Make a certificate | `mkcert -install`, then the two lines below | same | same |
| 6. Start | `docker compose up -d --build` | same | same |
| 7. Make your account | `node scripts/selfhost-create-user.mjs` | same | same |
| 8. Open the app | `http://127.0.0.1:8080` | same | same |

Step 5, all systems. These two lines make a certificate your browser trusts:

```
mkdir docker/certs
mkcert -cert-file docker/certs/api.crt -key-file docker/certs/api.key 127.0.0.1 localhost
```

Step 4 writes `.env` and refuses to replace one that exists. It prints no secret.
The build in step 6 reads `.env`, so the app already points at `https://127.0.0.1:8443`.
Step 7 asks for your email, then your password twice. Nothing echoes. You need 12 or more characters.

Then, in the app: Settings, Account, Sign in.

## What you must keep

| Item | Why |
|---|---|
| `.env` | A new `.env` cannot open an old database volume. Keep a copy in your password manager. |
| The `bujo-db` volume | It holds your account and your synced journal. |
| A backup | Use the app's backup. A backup that you never restored is not a backup. Restore one once. |

## Change or lose the password

There is no change-password step yet, and no reset by email (no mail server). The create-user
script refuses an email that already exists. This is an open gap. Your journal stays on the
device whatever happens to the login.

## Not covered

| Not covered | Why |
|---|---|
| More than one person | Sign-up is off. Each extra account needs another script run. |
| Access from your phone or another PC | Ports bind to this machine. Publishing them needs a real certificate and a decision from you. |
| Password reset by email | No SMTP. |
| Google sign-in | Not used in this stack. |
| Use outside this machine | Tested on one Windows machine with Docker 29.6.2, with a self-signed certificate. Not tested on macOS or Linux. |
| Desktop app (Tauri) CSP | It still allows `https://localhost:8443`, not `https://127.0.0.1:8443`. |

## Measured on the first live run (2026-12-24)

One Windows machine, Docker 29.6.2, every service healthy. The test used ports 18080 to 18443,
because Plane holds 8080 and 8443 on that machine.

| Check | Result |
|---|---|
| gotrue migrations on this Postgres | 78 applied |
| Create the account through the admin API | 200 |
| `/auth/v1/admin` through the proxy | 404 |
| Sign-up | refused, 422 |
| supabase-js sign-in, insert, update if unchanged, read back | pass |
| A stale write (old `updated_at`) | 0 rows changed |
| Insert under another id | refused, 42501 |
| Anon key reads `journals` | refused, 42501 |
| 20 wrong passwords | 5 times 400, then 429 |
| CORS preflight from `http://127.0.0.1:8080` | allowed; an unlisted origin gets no header |
| Settings, Account, Sign in in Chromium | signed in, email shown, sync started, 0 console errors |

Two bugs were found on that run and fixed: the image build left out `src-tauri/tauri.conf.json`
(which `tsc -b` reads), and the web healthcheck asked `localhost`, which resolves to `::1` where
nginx does not listen.

## Upgrade an old stack

`docker/*.sql` and `03-auth.sh` run only on an empty database volume. If you ran the stack
before, apply them by hand (both are safe to run again):

```
docker compose up -d db
docker cp docker/02-security.sql bujo-db:/tmp/02-security.sql
docker exec bujo-db psql -U bujo -d bujo -v ON_ERROR_STOP=1 -f /tmp/02-security.sql
docker compose up -d --force-recreate db
docker compose exec db sh /docker-entrypoint-initdb.d/03-auth.sh
docker compose up -d
```

## How it fits together

| Part | Detail |
|---|---|
| One secret | `PGRST_JWT_SECRET` feeds both `auth` (signs) and `api` (checks). |
| The token | `{"role":"authenticated","sub":"<user id>"}`. Row level security on `journals` lets a row be read only when its `owner` equals `sub`. For an account, the row `id` must equal `sub` too, as in the cloud schema. |
| The public key | `VITE_SUPABASE_ANON_KEY` is a token with role `web_anon`. That role has no grants. It is public by design. |
| Paths | supabase-js adds `/auth/v1` and `/rest/v1` to `VITE_SUPABASE_URL`. nginx sends them to `auth` and `api`. |
| Admin API | nginx answers 404 for `/auth/v1/admin`. Only the script reaches it, on `127.0.0.1:9999`, with a 60 second token. |
| Rate limit | `/auth/v1/token`: 10 a minute, burst 5, then 429. |
| Two sync paths | Settings, Self-host (a pasted token) still writes the same `journals` table. Both paths obey the same row rule. |

## If it fails

| What you see | Look at |
|---|---|
| `required variable ... is missing` | `.env` is missing a value. Run step 4 again on a fresh folder, or add the value. |
| Browser warns about the certificate | Step 5 was not done, or `mkcert -install` did not run. |
| `Cannot reach the auth service` | `docker compose ps`, then `docker compose logs auth`. |
| `Invalid login credentials` | Wrong email or password. After 5 fast tries wait one minute (429). |
| `auth` restarts at boot | `docker compose logs auth`. A missing role means `03-auth.sh` did not run, see Upgrade. |
