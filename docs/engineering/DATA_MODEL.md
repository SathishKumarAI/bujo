# Data model & storage

bujo is **local-first**: there is no server and no database. The entire journal
is one JSON object (`JournalData`) kept in the browser's `localStorage`. This doc
is the source-of-truth map of that model and how it's persisted, hosted, and
synced. The authoritative types live in [`../../src/lib/types.ts`](../../src/lib/types.ts).

> **Why it stays that way, and what is wrong around it:**
> [`DATA-STORE-DECISION.md`](./DATA-STORE-DECISION.md) measures the blob at ten
> years (~2.35 MB, ~47% of quota — no database is warranted), counts the
> **eleven** places that accept journal bytes, and records ten silent-loss
> defects in the sync periphery — seven now fixed, one (photos never syncing)
> still open and blocked on a payload-size decision. Read it before changing any
> persistence path.

## Where data lives

| Key | Contents | Written by |
|---|---|---|
| `bujo:data` | The full `JournalData` JSON (plaintext) | `lib/storage.ts` `save()` |
| `bujo:enc` | AES-GCM blob of the same JSON, when a passcode is set | `lib/crypto.ts` + `storage.ts` |
| `bujo:health:<provider>` | Health token. Plain JSON with no passcode; sealed text `{"v":3,iv,data}` under the data key with one (plain token only in memory) | `lib/import/connect.ts` |
| `bujo:dk` | The data key, wrapped by the passcode: `{wraps:[EncryptedBlob]}`. Two wraps only while a passcode change is in flight | `lib/dataKey.ts` |
| `bujo:notified:<date>` | One-shot flag: OS reminder already fired today | `ReminderBanner` |
| `bujo:penalty-dismissed:<date>` | One-shot flag: today's penalty dismissed | `PenaltyCard` |

When a passcode is set, `bujo:data` is **removed** and only the encrypted
`bujo:enc` remains; unlock decrypts it into memory (see `DECISIONS.md` D-30).

## `JournalData` (the root object)

One object, versioned by `SCHEMA_VERSION`, migrated forward on load by
`storage.ts` `migrate()`.

| Field | Type | What it holds |
|---|---|---|
| `version` | `number` | Schema version for migrations |
| `entries` | `Entry[]` | Rapid-log bullets (task/event/note) |
| `habits` | `Habit[]` | Tracked habits (check or count) |
| `habitLog` | `Record<day, habitId[]>` | Which check-habits were done each day |
| `habitValues` | `Record<day, Record<habitId, number>>` | Count-habit values per day |
| `habitSkips` | `Record<habitId, day[]>` | Planned skip days (don't break streak) |
| `metrics` | `DailyMetric[]` | Mood/stress/sleep/nutrition per day |
| `workouts` | `Workout[]` | Every logged session, all modes (`setRows` for strength) |
| `routines` | `Routine[]` | Saved reusable workout routines |
| `bodyMetrics` | `BodyMetric[]` | Weight + measurements over time |
| `progressPhotos` | `ProgressPhoto[]` | Physique photos (downscaled data-URLs) |
| `friends` | `Friend[]` | Contacts (manual + opt-in GitHub public-profile fields) |
| `cycle` | `CyclePoint[]` | Opt-in cycle/temperature points |
| `gratitude` | `Gratitude[]` | One gratitude line per day |
| `memories` | `Memory[]` | One daily memory (+ optional photo) |
| `birthdays` | `Birthday[]` | Recurring birthdays |
| `monthly` | `MonthlyMeta[]` | Per-month location/goals/photo |
| `collections` | `Collection[]` | Custom free-form list pages |
| `recurrences` | `Recurrence[]` | Rules that auto-materialise entries |
| `stickers` | `Record<day, string[]>` | Per-day emoji decorations |
| `nofap` | `Streak` | Opt-in abstinence streak |
| `challenges` / `challengeLog` | `Challenge[]` / nested | 75-Hard-style challenges + daily check-ins |
| `devSessions` | `DevSession[]` | Developer focus/coding sessions |
| `settings` | `Settings` | Units, theme, accent, reminders, storage mode, … |

### Optional Cycle fields

Every field here is optional and additive. Absent means not answered. No
existing entry changes meaning.

| Field | On | What it holds |
|---|---|---|
| `pads` | `CyclePoint` | "How many pads or tampons today?", asked on a Heavy day only. A whole number, 0 to 99. Printed per cycle on Print for my doctor. Kept if the answer later changes from Heavy |
| `cycleHidden` | `Settings` | "Hide this page" is on. The Cycle page and its tab show a plain cover named Notes until the passcode is typed. Cleared by Erase cycle data |

Merge: the cycle log never leaves the device (`lib/cyclePrivacy.ts`
`forEgress`), so `pads` needs no merge rule. The cycle backup file carries
whole entries, so `pads` is in it. `cycleHidden` is a plain setting and takes
the shallow settings merge, last write wins.

Images (memory photos, monthly photos, progress photos) are downscaled to a
≤1024px JPEG data-URL (`lib/image.ts`, quality 0.72), then **stored in IndexedDB
`bujo-images`** with only an `img:<id>` reference left in the journal
(`lib/imageStore.ts`). They are therefore *not* in `bujo:data` and *not* on the
~5 MB localStorage budget — which is why the storage meter, which measures that
budget, does not count them. With a passcode set each value is sealed text
(`{"v":3,iv,data}`, AES-GCM under the data key) instead of a data URL; plain values from
before the passcode are sealed on set and on every unlock, and decrypted back when the
passcode is removed.

**Change passcode** re-wraps the data key (`bujo:dk`) and re-seals the journal blob; photos and
tokens are never rewritten. The order is overlap wrap, journal flip, drop old wrap, so a
crash at any point opens with the old or the new passcode. The next unlock drops a wrap that
the crash left behind.

**Backup files.** `cadence-backup-DATE.json` is plain. `cadence-backup-DATE.encrypted.json`
is `{"format":"cadence-encrypted-backup",v,salt,iv,data}`: the same JSON sealed with the
journal passcode (`lib/backupFile.ts`). Restore asks for the passcode only for this kind.

Two consequences worth knowing:

- **IndexedDB is canonical for photo bytes**, and it is the one part of the
  journal that is not covered by a JSON export unless the export inlines them.
  `inlineImages` does that for the download buttons.
- **Photo bytes sync within a size budget, not beyond it.** Pushes inline the
  photos and pulls re-externalise them, so the bytes travel and the receiving
  device's blob stays small. The three *network* paths cap that at
  `SYNC_INLINE_BUDGET` (2.8 MB of JSON), because Vercel's request-body limit is
  4.5 MB and a year of weekly progress photos is ~8 MB inlined — over the cap
  they push ids as before and the UI says "Synced without photos", which beats
  the whole push failing. Folder, Drive and gist have no limit and always
  inline. The unbounded fix is blob-per-photo; tracked as F-1 in
  [`DATA-STORE-DECISION.md`](./DATA-STORE-DECISION.md).

## Built-in reference data (not user data)

Encoded as code, shipped with the app, never written to storage:

- `lib/programs.ts` — the pull-up novice program, the 12-week hypertrophy block,
  the pull-up workout-format library, progression exercises, ability table.
- `lib/penalties.ts` — the 300-entry penalty catalogue.
- `lib/foods.ts` — the American + Indian food macro database.
- `lib/exerciseInfo.ts` — per-exercise form cue + injury watch.

## Outbound network (all opt-in, no analytics)

The app makes **no** network calls by default. Opt-in calls, each user-triggered:

| Call | When | Endpoint |
|---|---|---|
| Weather | "Auto-log weather" on | open-meteo + browser geolocation |
| Cloud sync | a storage mode chosen | Google Drive / GitHub gist / local folder |
| Friend enrich | a GitHub username entered | `api.github.com/users/{u}` (public, official) |

No third-party trackers, ad networks, or people-search services are ever contacted.

## Persistence, export, sync

- **Save**: every state change writes `bujo:data` (or `bujo:enc`) synchronously.
- **Export / import**: `exportJSON` / `exportMarkdown` / `importJSON` in
  `storage.ts` (Settings → Data). JSON is the full, restorable backup.
- **Optional cloud** (opt-in, still client-side):
  - *Own folder* — File System Access API into a cloud-synced folder (`fscloud.ts`).
  - *Google Drive* — `appDataFolder` via the user's own OAuth client (`gdrive.ts`).
  - *GitHub gist* — a private gist holding `bujo.json` (`github.ts`).

## Hosting

Static-only. `vite build` emits `dist/`; any static host works because
`vite.config.ts` sets `base: './'` (relative asset paths) and routing is
query-param based (`?view=`), so no SPA rewrite rules are needed.

**Nothing is currently hosted.** The Pages workflow was retired in D-49 — it ran
eight times and failed eight times, because Pages was never enabled in repo
settings. Options if you want a deployed build back:

- **Vercel** — the only target that can serve `api/sync.ts` and `api/feedback.ts`
  and apply the security headers in `vercel.json`. Driven from a dev box via
  `scripts/ship.sh`.
- **GitHub Pages / Netlify / Cloudflare Pages** — build command `npm run build`,
  output `dist`, no env vars. Static only: the `/api/` functions will 404 and the
  `vercel.json` headers (CSP, HSTS, `X-Frame-Options`, COOP/CORP) do not apply,
  so `bujocloud` sync and the feedback button stop working. For Pages
  specifically, enable it under *Repo → Settings → Pages → Build and deployment:
  GitHub Actions* **before** restoring a deploy workflow, or it fails with a 404.

Because there is no backend, hosting never sees user data — it only serves the
app shell. A true multi-device account/sync backend is intentionally out of
scope (see `TICKETS.md` R2-10); the at-rest encryption is the client half of it.

## Hosting on Vercel (single user)

`vercel.json` configures a static Vite deploy (build → `dist`, SPA rewrite, asset
caching). Two ways to ship:
- **Git integration** — import the repo at vercel.com; auto-deploys on push.
- **CLI** — `npx vercel` (preview) / `npx vercel --prod` (production).

**Where the data lives (single user):** the app is **local-first** — Vercel only
serves the static app shell; **your journal stays in *your* browser**
(localStorage + IndexedDB for photos). Vercel never sees your data. For
multi-device, turn on the built-in own-cloud sync (Drive / GitHub gist / folder)
in Settings → Data & Cloud. Zero backend, zero per-user cost, fully private.

**If you want the data stored server-side** (so it follows you without bringing a
cloud): add **Vercel Blob or KV** + one serverless function that saves/loads the
`JournalData` JSON behind a passphrase. That's a small backend (a Vercel Function
+ a token); optional, and it makes us a data processor — keep the at-rest
encryption (passcode) on if you go this way. Not needed for the local-first plan.

### Live deployment

Production: **https://bujo-journal.vercel.app** (Vercel, project `bujo`).
Deployment Protection is **off** so it's publicly reachable; privacy is handled
client-side (optional passcode + at-rest encryption).

**Sharing with others:** send the link. Local-first means every visitor gets
their own private journal in their own browser — no accounts, no shared data, no
backend. Each user enables their own cloud sync (Drive/gist/folder) for
multi-device, and exports JSON backups. A server-side multi-account system would
require a backend (Vercel Blob/KV + auth) and is out of the local-first scope.

### Cloud sync (Vercel Blob, E2E-encrypted) — WORKING

Settings → Data & Cloud → **Cloud sync**: enter one **passphrase**, then
**Push**/**Pull**. How it works (`api/sync.ts` + `lib/bujocloud.ts`):
- The journal is **encrypted in the browser** (PBKDF2→AES-GCM, `crypto.ts`) before
  upload — the server only ever stores **ciphertext**.
- The storage path is `sync/<sha256(passphrase)>.json` — a hash of the passphrase,
  never the key — so the path is unguessable and reveals nothing.
- Backed by a **public Vercel Blob store** + a serverless function (`/api/sync`,
  Node runtime). Free tier covers a personal user easily. No accounts.
- Same passphrase on another device → your data. **Lost passphrase = no recovery.**

Verified live: `POST /api/sync` → `{ok:true}`; `GET /api/sync?code=…` round-trips.
Note: the SPA rewrite in `vercel.json` excludes `/api/` so functions aren't
swallowed by the index.html fallback.

### Supabase accounts + per-user sync (LIVE)

A second, account-based sync alongside the passphrase one. Settings → Data &
Cloud → **Account**.
- **Guest (anonymous) auth** by default — "Continue as guest" → instant private
  account; data syncs to the user's own row.
- **Email sign-up/login**; a guest can **"Save to an account"** (account linking)
  to keep their data + gain recovery.
- Storage: one row per user in `public.journals` (`user_id` PK, `data` jsonb),
  **row-level security** scopes every read/write to `auth.uid()` (schema in
  `docs/engineering/supabase.sql`). Auto-sync: pull on load, push on change (`App.tsx`).
- Config: `lib/supabase.ts`; client is **null/disabled** unless
  `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` are set, so the local-first app
  is unaffected when unconfigured. Project: `ueahhgqxshfvkjgcwtnh` (anon key is
  public; the service token was used once for setup and revoked).

**Two sync options ship together:** Supabase accounts (login, recovery, guest)
*or* the Vercel-Blob passphrase E2E sync (no-account, max privacy). User picks.

## Sessions · the activity registry (schema 3)

`Workout.src` and `Workout.srcSig` exist only on imported workouts. `src` matches a
re-import to its row. `srcSig` signs what the importer last wrote, so an edit by
the person is kept on the next fetch. Both are optional; older rows have neither.

`Workout.activity` is a **key from `src/domain/activities.ts`**, never a
free-form label. Everything else about a session's shape is derived from it:

| Derived | From | Used for |
|---|---|---|
| mode (`cardio` / `strength` / `sport`) | `modeOf(activity)` | which activities the select offers, which copy shows |
| which fields to render | `ACTIVITIES[activity].required` | the log form asks only for what the activity has |
| which stat headlines | `ACTIVITIES[activity].best` | the summary strip's third tile |
| human label | `labelOf(activity)` | lists, CSV, calendar export, search |

**Mode is never stored.** A persisted mode could contradict its own activity; a
derived one cannot. This is why the "cardio session shows a strength sets field"
class of bug is structurally impossible rather than individually patched.

### Distance is canonical kilometres

`Workout.distanceKm` is metric in storage; the user's `settings.distanceUnit`
(mi by default) is a display concern converted at the form boundary only, in
`lib/units.ts`.

Before schema 3 the form wrote its raw value straight through, so the field held
whatever unit was on screen. Half the readers believed the name and divided by
1.60934, half believed the value and printed it raw — the same 3.1 showed as
both "3.1 mi" and "1.9 mi" on one screen.

### Schema 3 migration

Two conversions in `migrate()`, with different rules:

- **Activity normalisation is idempotent** (a key maps to itself), so it runs on
  every load and stays the tolerant reader for payloads arriving from an older
  client via cloud sync.
- **The distance conversion is NOT idempotent** — a second pass multiplies by
  1.61 again — so it is gated on the stored `version`. That gate is the reason
  the version was bumped. There is a test that migrates three times and asserts
  the value never moves; any future data-shape migration here needs the same
  treatment.

The distance half is unavoidably best-effort: v2 stored no per-row unit, so the
only signal is the journal's *current* `distanceUnit`. Exact for anyone who
never touched the toggle; wrong for rows entered before a mid-history switch,
which are already wrong today. No care here recovers information v2 never wrote.
