# Auth and sync

Scope: `src/lib/supabase.ts`, `supabase/schema.sql`, `supabase/migrations/`,
`api/sync.ts`, `api/health-token.ts`, `api/feedback.ts`,
`src/lib/import/connect.ts`.

What is already good:

- Supabase client: `flowType: 'pkce'`, `detectSessionInUrl: true`
  (`src/lib/supabase.ts:123`, `:137`). `redirectTo` is the same origin
  (`src/lib/supabase.ts:242`), so the app is not an open redirect.
- `supabase/schema.sql:109-130`: RLS enabled and forced, four policies on
  `owner = auth.uid()`, `revoke all … from anon`, grants to `authenticated` only.
- No `service_role` string in `src/`, `api/` or `dist/`. The bundle reads only
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- All three functions set `Cache-Control: no-store` and set no CORS header, so
  a browser on another origin cannot read their replies.
- Errors: `api/sync.ts` and `api/health-token.ts` return fixed strings, never
  the thrown message.

## API-1 · Medium · `/api/sync` takes unauthenticated 8 MB writes with no rate limit

**Status: Fixed in `4da63908`** (2026-12-23). Writes pass three counters in
the existing Blob store (`api/_limit.ts`): 400 per journal and 600 per IP in
10 minutes, 20 new journals per IP a day, 429 with `Retry-After` over a
limit. Payloads over 3 MB get 413. Measured: the demo journal is 229 443
characters on the wire, so the margin is 13 times. A daily journal reaches
3 MB in about 4.5 years (1 321 bytes of JSON a day, see `MAX_PAYLOAD` in
`api/sync.ts`). 1 MB was rejected: a real person reaches it in 18 months. Not done: the 40-hex code rule
and the `EncryptedBlob` shape check.

**Evidence**

- `api/sync.ts:142`: the only write check is `payload.length > 8_000_000`.
- `api/sync.ts:144`: `put(…, { access: 'public', allowOverwrite: true })`.
- `api/sync.ts:43`: a code is any 16 to 128 hex characters, chosen by the caller.
- No rate limit, no auth, no quota per code.

**Impact**

- Anyone can write 8 MB blobs at as many new codes as they like. That fills
  the owner's Vercel Blob store and bills the owner (cost abuse). Each write
  also costs a `list` and a `copy` in `archive()`.
- A caller who knows a code can overwrite it. The three-deep history makes
  that recoverable, but a patient caller can push past it in 30 minutes
  (three writes 10 minutes apart).

**Fix**

- Smallest: accept only 40-hex codes (`/^[a-f0-9]{40}$/`, the length
  `deriveCode` writes) so random codes are one fixed shape, and add a durable
  per-IP limit (Vercel KV, Upstash, or Vercel Firewall rate-limit rule on
  `/api/sync` POST).
- Also: check the payload is an `EncryptedBlob` shape (`v`, `salt`, `iv`,
  `data`) before `put`, so the store holds only ciphertext.

**How to verify the fix**

- Unit test in `api/_sync.test.ts`: a POST with a 16-hex code returns 400; a
  POST whose payload is not `{v,salt,iv,data}` returns 400.
- Firewall rule: confirm in the Vercel dashboard, then 20 POSTs in a minute
  from one IP against a preview deployment return 429 after the limit.

## API-2 · Medium · Garmin owner passphrase has no attempt limit

**Status: Fixed in `d0de656b`** (2026-12-23). Wrong passphrases are counted
per IP in the Blob store: 10 free, then a wait that doubles from 1 minute to
1 day, 429 with `Retry-After`. A right passphrase clears the count. Not done:
the 20-character minimum for `GARMIN_OWNER_PASSPHRASE`, because it would
503 the owner if the value in Vercel is shorter.

**Evidence**

- `api/health-token.ts:164-167`: `mint()` compares the passphrase with
  `timingSafeEqual` and returns 401 on a miss. Nothing counts misses.
- The endpoint is public (`POST { action: 'exchange', provider: 'garmin', passphrase }`).

**Impact**

- An attacker can guess the owner's passphrase online, as fast as Vercel
  answers. A hit mints a token for the OWNER's Garmin account, which is sleep,
  heart rate and activity data.
- Severity depends on the passphrase length the owner set in Vercel.

**Fix**

- Add a durable per-IP limit on `exchange` and `refresh` for key providers
  (for example 5 per hour), and require `GARMIN_OWNER_PASSPHRASE` to be at
  least 20 characters (return 503 `not configured` if shorter).

**How to verify the fix**

- `api/_health-token.test.ts`: with a 10-character env passphrase, `exchange`
  returns 503. With a 6th wrong guess in the window, it returns 429.

## API-3 · Medium · `/api/feedback` files issues with raw Markdown and a per-instance limit

**Status: Fixed in `47539fb1`** (2026-12-23). Every `@` gets a zero-width
space after it; all typed text sits in a fence it cannot close; `meta.url`
and `meta.ua` are capped at 300; the limit is 10 an hour per IP in the Blob
store. Tests: `api/_feedback.test.ts`.

**Evidence**

- `api/feedback.ts:36-42`: the limit is an in-memory `Map`, 5 per minute per
  instance, cleared at 5000 IPs. The file says so.
- `api/feedback.ts:62`: the message is 3 to 5000 characters and goes into the
  issue body as is.
- `api/feedback.ts:79-81`: `meta.url` and `meta.ua` have no type check and no
  length cap.

**Impact**

- Anyone can make the owner's GitHub token open issues on the repo. The body
  can `@mention` any GitHub user (each gets a notification from the owner's
  repo) and carry links and images. Spam at scale can get the token or repo
  flagged.
- A large `meta` makes the GitHub call fail (body limit), which is only noise.

**Fix**

- Cap and type `meta`: `String(meta.url ?? '').slice(0, 300)`, same for `ua`.
- Break mentions: replace `@` with `@​` in message, contact and meta.
- Put the user text in a fenced block so Markdown does not render.
- Make the limit durable (same store as API-1), or add Turnstile.

**How to verify the fix**

- A unit test with the `fetch` mocked: message `hi @someone` produces a body
  with no `@someone` match; a 10 000-character `meta.ua` is cut to 300.

## AUTH-2 · Low · Supabase update policy does not pin `id`

**Status: Fixed in `a08467bd`** (2026-12-23), as a file. The new migration
`supabase/migrations/2026-12-23-update-policy-pins-id.sql` must still be run
in the Supabase SQL Editor. `schema.sql` has the same line for a fresh project.

**Evidence**

- `supabase/schema.sql:126`: `for update using (owner = auth.uid()) with check (owner = auth.uid())`.
  The insert policy checks `id = auth.uid()`; the update policy does not.

**Impact**

- A signed-in user can `update journals set id = '<other uuid>'` on their own
  row. If that account has no row yet, its first sign-in then fails on the
  primary key and its journal cannot sync. It needs the victim's user id,
  which is not public. No data is read.

**Fix**

- `with check (owner = auth.uid() and id = auth.uid())`.

**How to verify the fix**

- In the SQL editor, as a test user:
  `update journals set id = gen_random_uuid() where id = auth.uid()` returns
  `new row violates row-level security policy`.

## AUTH-4 · Low · `/api/sync` still reads the code from the query string

**Status: Fixed in `4da63908`** (2026-12-23). The `req.query.code` arm is
gone. Every client caller sends the header (GET) or the body (POST).

**Evidence**

- `api/sync.ts:61`: `const q = req.query.code` is the last fallback.
- The comment above it says to drop it one release after COD-267. The client
  sends the header today (`src/lib/bujocloud.ts:49`).

**Impact**

- A cached old bundle, or any caller, can still put the code in a URL. URLs
  go into Vercel access logs and CDN logs. A logged code lets the reader fetch
  the ciphertext and attack the passphrase offline.

**Fix**

- Delete the `req.query.code` arm.

**How to verify the fix**

- `api/_sync.test.ts`: `GET ?code=<40 hex>` with no header returns 400.

## AUTH-1 · Info · Supabase journals are readable by the server

- `supabase/migrations/2026-10-14-journal-in-the-clear.sql:1-30` records the
  choice: `data jsonb` is plaintext, RLS is the only wall between accounts,
  and a `service_role` key or a dump reads every journal. Cycle data is
  stripped before egress (`egress.contract.test.ts`).
- No action; keep it stated on the sign-in screen.

## AUTH-3 · Info · Health OAuth uses PKCE S256 and checks `state`

- `src/lib/import/connect.ts`: verifier and `state` are 48 random bytes each,
  kept in `sessionStorage` for one redirect, and `finishReturn` refuses a
  return whose `state` or provider id does not match.
- `api/health-token.ts` `exchange` requires a verifier of 43 or more
  characters. `redirectUri` accepts any `http(s)://` URL; the provider checks
  it against the registered one, so this is acceptable.
- The GET proxy forwards only listed paths, two day params checked against
  `^\d{4}-\d{2}-\d{2}$` and a token-shaped `next_token`.
