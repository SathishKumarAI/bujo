# Repo hygiene

Scope: git history (all refs), `.gitignore`, credential files on disk in the
main checkout. No secret value was opened or copied. Files were read with
values replaced by `<redacted>`.

## HYG-2 · Info · No secret in git history

- `git rev-list --all --count`: 2344 commits.
- `git log --all -p` piped through a regex for GitHub tokens (`ghp_`,
  `github_pat_`), Anthropic and OpenAI keys (`sk-ant-`, `sk-`), AWS
  (`AKIA`), Supabase access tokens (`sbp_`), Vercel Blob tokens
  (`vercel_blob_rw_`), PEM private keys, JWTs (`eyJhbGciOiJ…`), Slack
  (`xox?-`), Google API keys (`AIza`), and `SUPABASE_SERVICE_ROLE_KEY=`,
  `BLOB_READ_WRITE_TOKEN=`, `GITHUB_TOKEN=` assignments: 0 matches.
- `git log --all --name-only` for `.env`, `.pem`, `.key`, `.p12`, `.bak`,
  `.orig`, `id_rsa`, `credentials`, `cookies`: only `.env.example`, which
  holds placeholders (`https:...`, `your-a...`).
- `dist/` scan for the same patterns and for `service_role`: 0 matches,
  0 `.map` files.

## HYG-1 · Low · `.gitignore` has no rule for credential copies

**Evidence**

- `.gitignore` covers `.env*`, `*.local`, `.vercel`, `docker/certs/`.
- It has no `*.bak`, `*.orig`, `*.export`, or dated-copy rule (for example
  `*.env.2026-*`, `*-backup.*`). The workspace rule in the owner's global
  `CLAUDE.md` asks for these.

**Impact**

- A copy such as `docker/api.key.bak` or `cookies.json.orig` outside the
  ignored folders can be committed by `git add -A`.

**Fix**

- Add:

  ```
  *.bak
  *.orig
  *.export
  *.key
  *.pem
  *-backup.*
  *.20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]*
  ```

**How to verify the fix**

- `touch x.bak x.orig x.key && git status --short` shows none of them.
  Remove the three files after.

## HYG-3 · Low · Powerful tokens on disk in the main checkout

**Evidence** (key names only)

- `.env.local` holds `BLOB_READ_WRITE_TOKEN`, `SUPABASE_ACCESS_TOKEN`,
  `VERCEL_OIDC_TOKEN`, `VITE_SUPABASE_ANON_KEY`, and `VERCEL_*` metadata.
  It looks like the output of `vercel env pull`.
- `.vercel/.env.production.local` exists.
- `.env` holds `POSTGRES_PASSWORD` and `PGRST_JWT_SECRET`.
- `docker/certs/api.key` exists (self-host TLS key).
- All are gitignored and none is in history (HYG-2).

**Impact**

- `SUPABASE_ACCESS_TOKEN` is a personal management token: it can read and
  change every Supabase project on the account, including the
  `service_role` key. `BLOB_READ_WRITE_TOKEN` can list, read, overwrite and
  delete every sync blob, which the public endpoint cannot do.
- Vite loads `.env.local` for vitest, so every test and every dependency
  that runs in the test process can read these from the environment.
- Any tool or agent that reads the working tree can read them.

**Fix**

- Remove `SUPABASE_ACCESS_TOKEN` from `.env.local`; keep it in the OS
  credential store or pass it per command. If it was ever shared, revoke it
  in Supabase → Account → Access Tokens and make a new one.
- Keep `BLOB_READ_WRITE_TOKEN` only in Vercel unless a local script needs it.
  Rotate it in Vercel → Storage → the Blob store → Tokens if exposure is
  suspected.
- `VERCEL_OIDC_TOKEN` expires on its own; delete the pulled file when done.

**How to verify the fix**

- `sed -E 's/=.*/=<redacted>/' .env.local` no longer lists the two names.
