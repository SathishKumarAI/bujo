# Security audit, 2026-12-23

A defensive review of the web app, the Vercel functions, the Supabase schema,
the self-host Docker stack, data on the device, the supply chain and the repo.
It builds on `docs/security/` (the 2026-06-17 hardening, the sync hardening
plan, the PostgREST hardening). It does not repeat what those files fixed.

| Change | File |
|---|---|
| Headers, CSP, XSS sinks, deep links, service worker | `web.md` |
| Supabase, RLS, `api/sync.ts`, `api/health-token.ts`, `api/feedback.ts` | `auth-and-sync.md` |
| Passcode, encryption, erase, backups, CSV, import parsers | `data-protection.md` |
| `npm audit`, lockfile, install scripts, CI actions | `supply-chain.md` |
| Dockerfile, image, compose stack, initdb SQL | `docker.md` |
| Git history, `.gitignore`, local credential files | `repo-hygiene.md` |
| Every command run, with its exit code | `verification.md` |

## What was reviewed

- Commit `217944fb` (`origin/main` on 2026-12-23), in an isolated worktree.
- The source under `src/`, `api/`, `supabase/`, `docker/`, `.github/`.
- The built `dist/` (`npm run build`, exit 0).
- A locally built image `bujo-audit:local`, run on `127.0.0.1:4346` and
  `127.0.0.1:4347`.
- A throwaway Postgres (`postgres:16-alpine`, already on this machine) loaded
  with `docker/initdb.sql` and `docker/02-security.sql`, on `127.0.0.1:4348`.
- Four proof tests in a temporary vitest file (deleted before commit).

## Method

- Read the code at each trust boundary, then prove each claim with a command,
  a test or a measured response. Each finding gives Evidence, Impact, Fix and
  How to verify.
- Severity is for this app as deployed today: one owner, a public Vercel site,
  and an optional self-host stack.

## What was NOT tested, and why

| Not tested | Why |
|---|---|
| The production site, Vercel, Supabase, GitHub, health providers | Out of scope by rule: local only. The only remote traffic was package tooling: `npm ci` and `npm audit` (npm registry) and the base images and `npm ci` inside `docker build` (Docker Hub, npm registry) |
| Real Vercel header delivery | `vite preview` serves no `vercel.json` headers. The Vercel policy was read, not measured |
| Supabase dashboard settings (redirect allow-list, Google provider, rate limits, anonymous sign-in toggle) | Dashboard state, no file holds it |
| Vercel env vars and Blob store access settings | Remote state |
| Browser-level checks (voice input under `microphone=()`, CSP violations at run time) | No browser session was started for this audit. WEB-2 is marked unverified |
| Load, rate limits under stress, denial of service | Out of scope by rule |
| The Tauri desktop build | Only its config was read (WEB-7) |

## Findings

Sorted by severity. Each status is Open unless a commit is named.

| Id | Severity | Area | Title | Status |
|---|---|---|---|---|
| DOCK-1 | High | Docker | Hard-coded `authenticator` password plus settable JWT claims give read and write of every self-host journal | Open |
| API-1 | Medium | Auth and sync | `/api/sync` takes unauthenticated 8 MB writes with no rate limit (storage and cost abuse) | Fixed in `4da63908` |
| API-2 | Medium | Auth and sync | Garmin owner passphrase on `/api/health-token` has no attempt limit | Fixed in `d0de656b` |
| API-3 | Medium | Auth and sync | `/api/feedback` files GitHub issues with raw Markdown, uncapped meta fields and a per-instance rate limit | Fixed in `47539fb1` |
| DATA-1 | Medium | Data protection | Photos stay in plaintext in IndexedDB when a passcode is set | Fixed in `1848abf7` |
| DATA-2 | Medium | Data protection | Health tokens and the Garmin owner passphrase stay in plaintext in `localStorage` when a passcode is set | Fixed in `1848abf7` |
| DATA-3 | Medium | Data protection | A 4-character passcode is accepted for the at-rest encryption | Fixed in `9971d963` |
| SUP-1 | Medium | Supply chain | Production tree: 1 critical, 5 high, 1 moderate (`vite` 8.0.16 critical) | Open |
| DOCK-2 | Medium | Docker | Web container runs as root, writable root fs, all default capabilities | Open |
| DOCK-4 | Medium | Docker | Compose publishes web and API proxy on all interfaces, CORS `*` and password `bujo` by default | Open |
| DATA-4 | Low | Data protection | CSV export allows formula injection (`=`, `+`, `-`, `@`) | Open |
| DATA-5 | Low | Data protection | "Erase everything" does not revoke health tokens at the provider | Fixed in `15dc4753` |
| DATA-6 | Low | Data protection | A backup file is plaintext even when the journal is passcode protected | Fixed in `1848abf7` |
| DATA-8 | Low | Data protection | `bujo.ui.*` and `bujo:food-cache` stay in plaintext and show which sensitive pages are used | Open |
| AUTH-2 | Low | Auth and sync | Supabase update policy does not pin `id`, so a user can move their row to another account id | Fixed in `a08467bd` (migration to run) |
| AUTH-4 | Low | Auth and sync | `/api/sync` still accepts the sync code in the query string | Fixed in `4da63908` |
| WEB-1 | Low | Web | Self-host CSP has drifted from `vercel.json` and no test covers it | Open |
| WEB-7 | Low | Web | Tauri config sets `"csp": null` | Open |
| SUP-2 | Low | Supply chain | Full tree: 3 critical, 23 high, 35 moderate, 9 low, almost all dev tooling | Open |
| SUP-3 | Low | Supply chain | GitHub Actions pinned by tag, three workflows have no `permissions` block | Open |
| DOCK-3 | Low | Docker | Base images pinned by tag only, nginx 1.27 line, `Server` header shows the version | Open |
| DOCK-5 | Low | Docker | `.dockerignore` lets `docker/certs/*.key`, `.claude/` and nested `.env*` into the build stage | Open |
| HYG-1 | Low | Repo hygiene | `.gitignore` has no rule for `*.bak`, `*.orig`, `*.export` or dated copies | Open |
| HYG-3 | Low | Repo hygiene | Main checkout holds powerful tokens in `.env.local` (account-wide Supabase token) | Open |
| WEB-2 | Info | Web | `Permissions-Policy: microphone=()` can block the voice assistant (unverified) | Open |
| WEB-3 | Info | Web | Known residuals: `style-src 'unsafe-inline'`, `img-src https:` | Open |
| WEB-5 | Info | Web | Service worker caches no private response; navigation fallback has no `/api` denylist | Open |
| WEB-6 | Info | Web | No XSS sink in app code; hostile deep links stay plain strings | Open |
| AUTH-1 | Info | Auth and sync | Supabase journals are readable by the server (deliberate, COD-309) | Open |
| AUTH-3 | Info | Auth and sync | Health OAuth uses PKCE S256 and checks `state` | Open |
| DATA-7 | Info | Data protection | No prototype pollution through JSON import or merge; zip import has no decompressed size cap | Open |
| SUP-4 | Info | Supply chain | 14 dev packages with install scripts are not in `allowScripts` | Open |
| HYG-2 | Info | Repo hygiene | No secret found in 2344 commits of git history | Open |

Counts: High 1, Medium 9, Low 14, Info 9. Critical 0.

## Do these first

1. DOCK-1: take the password out of `docker/initdb.sql` and stop `authenticator`
   from logging in from anywhere but PostgREST.
2. API-1 and API-2: add a durable rate limit to the two public write paths.
3. DATA-1 and DATA-2: encrypt photos and health tokens under the passcode, or
   say on the passcode card that they are not covered.
4. SUP-1: move `vite` to the patched 8.x line.
