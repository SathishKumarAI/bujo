# Docker

Scope: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docker/*.conf`,
`docker/initdb.sql`, `docker/02-security.sql`, and the image built from them.

What is already good, measured on `bujo-audit:local`:

- Multi-stage. The final image holds only `dist/` and two nginx files
  (`docker history`: three `COPY` layers, 5.67 MB of `dist`).
- No `.map`, `.env*` or `*.key` file in `/usr/share/nginx/html`.
- The final image has no `VITE_*` value in `Config.Env`. The build args live
  only in the build stage.
- Every security header is on `/`, on a deep route and on `/sw.js`
  (3 of 3 checked headers on `/some/deep/route`).
- `/.git/config` answers the SPA shell, not a file. `/../../etc/passwd`
  answers 400.
- The DB port and Adminer are bound to `127.0.0.1` in compose.

## DOCK-1 · High · Hard-coded `authenticator` password plus settable JWT claims

**Evidence**

- `docker/initdb.sql:111`: `create role authenticator login password 'bujo' noinherit;`
  The password is a literal. It ignores `POSTGRES_PASSWORD`.
- `docker/02-security.sql:39`: `grant bujo_user to authenticator;`
- `docker/02-security.sql:59-63`: the only policy trusts
  `current_setting('request.jwt.claims')`, which any session can set.
- Measured on a throwaway DB started with `POSTGRES_PASSWORD=audit-strong-pw-xyz`:

  ```
  psql -h 127.0.0.1 -U authenticator  (password: bujo)
  select current_user                         -> authenticator
  set role bujo_user                          -> SET
  set request.jwt.claims = '{"sub":"victim-sub"}' -> SET
  select id, data from journals               -> victim | {"secret": "victim-journal"}
  ```

- Side effect: `docker-compose.yml:54` connects PostgREST with
  `authenticator:${POSTGRES_PASSWORD}`. With a strong `POSTGRES_PASSWORD`,
  that login fails, so the documented way to harden the stack breaks the API.

**Impact**

- Anyone who can reach Postgres can read and write every journal on the
  self-host stack. RLS and the JWT secret do not stop it.
- Who can reach it today: any process on the host (`127.0.0.1:5432`), any
  container on the compose network, and anyone who can use Adminer
  (`127.0.0.1:8081`). If a person removes the `127.0.0.1:` prefix, it is the
  internet.

**Fix**

- In `docker/initdb.sql`, do not set a password in SQL. Set it from the
  environment in an init shell script, for example
  `docker/01b-authenticator.sh` that runs
  `psql -c "alter role authenticator password '$AUTHENTICATOR_PASSWORD'"`.
- Add `AUTHENTICATOR_PASSWORD: ${AUTHENTICATOR_PASSWORD:?set it}` to `db`
  and use the same variable in `PGRST_DB_URI`.
- Optional, defence in depth: in `pg_hba.conf`, allow `authenticator` only
  from the `api` container's network.

**How to verify the fix**

- Start a fresh `db` volume. Run the four `psql` lines above with password
  `bujo`. Expect `password authentication failed`.
- `curl` an authenticated PostgREST upsert (see
  `docs/security/postgrest-hardening.md` → Verify). Expect 201.

## DOCK-2 · Medium · Web container runs as root, writable root fs, default capabilities

**Evidence**

- `docker image inspect`: `User=` (empty, so root).
- `docker exec … id`: `uid=0(root)`. `ps`: nginx master as `root`, workers
  as `nginx`.
- `docker inspect`: `ReadOnly=false CapAdd=[] CapDrop=[]`.
- `docker-compose.yml` `web`: no `read_only`, `cap_drop`, `security_opt`.
- Measured: the same image serves 200 with
  `--read-only --tmpfs /var/cache/nginx --tmpfs /var/run --tmpfs /tmp --cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add NET_BIND_SERVICE --security-opt no-new-privileges`.

**Impact**

- An nginx bug that gives code execution runs as root with a writable file
  system. The static site has no app code on the server, so this is a
  second-line control.

**Fix**

- Smallest: add to the `web` service in compose:

  ```yaml
  read_only: true
  tmpfs: [/var/cache/nginx, /var/run, /tmp]
  cap_drop: [ALL]
  cap_add: [CHOWN, SETUID, SETGID, NET_BIND_SERVICE]
  security_opt: [no-new-privileges:true]
  ```

- Better: use `nginxinc/nginx-unprivileged` on port 8080 and drop all
  capabilities.

**How to verify the fix**

- `docker compose up -d web`, then `curl -sI http://127.0.0.1:8080/` returns 200.
- `docker inspect bujo-web --format '{{.HostConfig.ReadonlyRootfs}} {{.HostConfig.CapDrop}}'`
  prints `true [ALL]`.

## DOCK-4 · Medium · Compose publishes on all interfaces with weak defaults

**Evidence**

- `docker-compose.yml:15` `"8080:80"`, `:86` `"8443:443"`, `:87` `"8480:80"`:
  no host address, so Docker binds `0.0.0.0` and also edits the host firewall.
- `docker-compose.yml:65`: `PGRST_SERVER_CORS_ALLOWED_ORIGINS: ${PGRST_CORS_ORIGINS:-*}`.
- `docker-compose.yml:26`: `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-bujo}`.
- No `healthcheck` on `api`, `api-proxy`, `adminer`. No `read_only` or
  `cap_drop` on any service.

**Impact**

- On a laptop on public Wi-Fi, the journal API proxy is reachable by the
  network. With CORS `*`, any web page can call it from a visitor's browser.
  The JWT check still applies, so this is exposure, not a bypass.
- A forgotten `.env` gives the superuser password `bujo`.

**Fix**

- Bind to loopback by default: `"127.0.0.1:8080:80"`, `"127.0.0.1:8443:443"`,
  `"127.0.0.1:8480:80"`. Say in the comment how to publish on purpose.
- `PGRST_CORS_ORIGINS` with no default: `${PGRST_CORS_ORIGINS:?set the app origin}`.
- `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set it}`.

**How to verify the fix**

- `docker compose config | grep -E "published|host_ip"` shows `127.0.0.1`
  for every port.
- `docker compose up` with no `.env` fails with the `:?` message.

## DOCK-3 · Low · Tag-only base images, nginx 1.27 line, version in `Server`

**Evidence**

- `Dockerfile:4` `node:24-alpine`, `Dockerfile:16` `nginx:1.27-alpine`.
  `docker-compose.yml:78` `nginx:alpine`, `:96` `adminer:4`. No `@sha256:`.
- Image env: `NGINX_VERSION=1.27.5`.
- `curl -sI http://127.0.0.1:4346/` returns `Server: nginx/1.27.5`.
  `docker/nginx.conf` has no `server_tokens off` (the API proxy has it).

**Impact**

- A re-tag upstream changes the image with no commit. The 1.27 mainline line
  gets no more fixes. The version string helps an attacker pick an exploit.

**Fix**

- Move to a supported nginx line and pin by digest:
  `FROM nginx:<version>-alpine@sha256:<digest>`. Same for `node`.
- Add `server_tokens off;` to the `server` block in `docker/nginx.conf`.

**How to verify the fix**

- `docker history` shows the digest. `curl -sI` shows `Server: nginx`.

## DOCK-5 · Low · `.dockerignore` lets keys and agent files into the build stage

**Evidence**

- `.dockerignore` excludes `.env` and `.env.*` at the root only. It does not
  exclude `docker/certs/`, `.claude/`, `src-tauri/`, `archive/`, or nested
  `**/.env*`.
- The main checkout has `docker/certs/api.key` (a TLS private key) and
  `.claude/worktrees/*` (full copies of the repo).
- `Dockerfile:8` `COPY . .` copies all of that into the build stage.
- The final image does not carry it (only `/app/dist` is copied), and
  `SecretsUsedInArgOrEnv` warns on `VITE_SUPABASE_ANON_KEY` (a public key,
  so that warning is noise).

**Impact**

- The private key sits in the local build cache. It leaks if someone pushes
  the build stage or uses a remote builder.

**Fix**

- Add to `.dockerignore`: `docker/certs`, `.claude`, `src-tauri`, `archive`,
  `**/.env*`, `*.key`, `*.pem`.

**How to verify the fix**

- `docker build --target build -t bujo-ctx . && docker run --rm bujo-ctx ls /app/docker /app/.claude`
  shows no `certs` and no `.claude`. Remove `bujo-ctx` after.
