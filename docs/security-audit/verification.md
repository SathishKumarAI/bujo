# Verification log, 2026-12-23

Every command below ran from the audit worktree on Windows 11, Git Bash,
Node 24, npm 11.16.0, Docker 29.6.2. Repeat them in this order.

## Setup and build

| Command | Result |
|---|---|
| `git fetch && git checkout -b docs/security-audit-2026-12 origin/main` | at `217944fb` |
| `npm ci --no-audit --no-fund` | exit 0, 1161 packages, 14 install scripts not in `allowScripts` |
| `npm run build` (`tsc -b && vite build`) | exit 0, precache 119 entries (4043 KiB) |
| `ls dist/assets/*.map \| wc -l` | 0 |
| `grep -rlE "sk_live\|service_role\|BLOB_READ_WRITE\|ghp_…\|github_pat_\|-----BEGIN\|AKIA…\|sbp_…\|eyJhbGciOi" dist` | no file |
| `grep -oE "innerHTML\|dangerouslySetInnerHTML\|new Function\|eval\(" dist/assets/*.js` | only `react-*.js` (17) and `recharts-*.js` (5), framework internals |

## Source sweeps

| Command | Result |
|---|---|
| `grep -rnE "dangerouslySetInnerHTML\|\.innerHTML\|outerHTML\|insertAdjacentHTML\|\beval\(\|new Function\|javascript:\|document\.write\|addEventListener\(['\"]message\|onmessage\|postMessage" src` (no tests) | 0 matches |
| `grep -rnE "location\.(href\|assign\|replace)\|window\.open\(\|redirectTo" src` (no tests) | `HealthConnectCard.tsx:90`, `supabase.ts:242` (same origin) |
| `grep -rniE "service_role" src api` (no tests) | 0 matches |
| `grep -rhoE "import.meta.env\.[A-Z_]*" src \| sort -u` | `BASE_URL`, `DEV`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

## Proof tests

A temporary vitest config and file, `scripts/_audit-config.tmp.mjs` and
`scripts/_audit-proofs.test.tmp.mjs`, deleted before the commit. Run with
`npx vitest run --config scripts/_audit-config.tmp.mjs`: 4 passed.

| Test | Output |
|---|---|
| 1 CSV formula | rows `…,=HYPERLINK("http://example.invalid","x"),` and `…,@SUM(1+1),` unquoted (DATA-4) |
| 2 `__proto__` import and merge | `polluted: undefined undefined` (DATA-7) |
| 3 hostile deep link | `{"view":"javascript:alert(1)","day":null,…,"surface":null,…,"on":null}` (WEB-6) |
| 4 `stripSyncSecrets` | 7 keys listed, 0 left (data-protection.md) |

To rebuild test 1 without the file: `entriesCsv` on a journal with one entry
whose `text` is `=1+1`; the second line ends `,=1+1,`.

## Supply chain

| Command | Result |
|---|---|
| `npm audit --omit=dev --json` | exit 1; critical 1, high 5, moderate 1, low 0 (SUP-1) |
| `npm audit --json` | exit 1; critical 3, high 23, moderate 35, low 9, total 70 (SUP-2) |
| `npm ls undici es-toolkit vite postcss nanoid --omit=dev` | `vite@8.0.16` via `@tailwindcss/vite`, `undici@6.26.0` via `@vercel/blob`, `es-toolkit@1.47.0` via `recharts` |
| `grep -c '"resolved"' package-lock.json` | 1247, all on `registry.npmjs.org` |

## Repo hygiene

| Command | Result |
|---|---|
| `git rev-list --all --count` | 2344 |
| `git log --all -p \| grep -nE "<token regex>"` (see `repo-hygiene.md`) | 0 matches |
| `git log --all --name-only --format= \| grep -iE "\.env\|\.pem$\|\.key$\|\.bak$\|\.orig$\|id_rsa\|credentials\|cookies"` | `.env.example` only |
| `sed -E 's/=.*/=<redacted>/' .env .env.local` (main checkout) | key names only, see HYG-3 |
| `find . -maxdepth 4 -name ".env*" -o -name "*.key"` (main checkout, no `node_modules`) | `.env`, `.env.local`, `.vercel/.env.production.local`, `docker/certs/api.key` |

## Docker

Ports were checked first:
`Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 4340 -and $_.LocalPort -le 4350 }`
printed nothing.

| Command | Result |
|---|---|
| `docker build -t bujo-audit:local .` | exit 0, 2 warnings `SecretsUsedInArgOrEnv` on `VITE_SUPABASE_ANON_KEY` |
| `docker history --no-trunc bujo-audit:local` | final layers: `COPY /app/dist` 5.67 MB, two nginx conf files |
| `docker image inspect bujo-audit:local` | `User=` (root), no `VITE_*` in Env, `NGINX_VERSION=1.27.5` |
| `docker run -d --name bujo-audit-web -p 127.0.0.1:4346:80 bujo-audit:local` | up |
| `curl -sI http://127.0.0.1:4346/` | 200, CSP, nosniff, DENY, Referrer-Policy, HSTS, Permissions-Policy, COOP, CORP, `Server: nginx/1.27.5` |
| `curl -sI http://127.0.0.1:4346/some/deep/route \| grep -ciE "content-security\|x-frame\|strict-transport"` | 3 |
| `curl -s http://127.0.0.1:4346/.git/config` | the SPA `index.html` |
| `curl --path-as-is http://127.0.0.1:4346/../../etc/passwd` | 400 |
| `docker exec bujo-audit-web id` | `uid=0(root)` |
| `docker exec bujo-audit-web find /usr/share/nginx/html -name "*.map" -o -name ".env*" -o -name "*.key"` | nothing |
| `docker run --read-only --tmpfs … --cap-drop ALL --cap-add CHOWN,SETUID,SETGID,NET_BIND_SERVICE --security-opt no-new-privileges` on `127.0.0.1:4347` | 200 (DOCK-2 fix works) |

Note for Git Bash: prefix `docker run` with `MSYS_NO_PATHCONV=1`, or
`--tmpfs /var/run` turns into a Windows path and fails.

### DOCK-1 proof

```
MSYS_NO_PATHCONV=1 docker run -d --name bujo-audit-db \
  -e POSTGRES_DB=bujo -e POSTGRES_USER=bujo -e POSTGRES_PASSWORD=audit-strong-pw-xyz \
  -v "$(pwd -W)/docker/initdb.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro" \
  -v "$(pwd -W)/docker/02-security.sql:/docker-entrypoint-initdb.d/02-security.sql:ro" \
  -p 127.0.0.1:4348:5432 postgres:16-alpine
docker exec bujo-audit-db psql -U bujo -d bujo \
  -c "insert into journals(id,data,owner) values ('victim','{\"secret\":\"victim-journal\"}','victim-sub')"
docker exec -e PGPASSWORD=bujo bujo-audit-db psql -h 127.0.0.1 -U authenticator -d bujo \
  -c "select current_user" -c "set role bujo_user" \
  -c "set request.jwt.claims = '{\"sub\":\"victim-sub\"}'" -c "select id, data from journals"
```

Result: `authenticator`, `SET`, `SET`, `victim | {"secret": "victim-journal"}`.

## Clean-up (only what this audit started)

| Command | Result |
|---|---|
| `docker rm -f bujo-audit-db bujo-audit-ro bujo-audit-web` | 3 removed |
| `docker rmi bujo-audit:local` | untagged and deleted |
| `docker volume rm 2ec6bc95…` | the anonymous volume of `bujo-audit-db` (created 21:38:38Z, label `com.docker.volume.anonymous`) |
| `rm scripts/_audit-config.tmp.mjs scripts/_audit-proofs.test.tmp.mjs` | removed before commit |

No `vite preview` was started. No process this audit did not start was
stopped.
