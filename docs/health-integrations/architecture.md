# Health integrations: architecture

**Every provider is one more adapter in front of the pipeline that already
exists.** A provider payload becomes `ImportRecord[]`, `lib/ingest` validates
and plans it, the user sees the diff, and it lands as one `replaceAll`. No
provider writes to the journal any other way. "Live" changes only how often
the adapter runs, never how its records land.

This file extends `docs/import/ingest-architecture.md`. It does not restate
the envelope, the range table or the conflict rule; it says what a networked
source adds to them. Read that file first.

---

## 1. What already exists and is reused

| Need | Reuse | Where |
|---|---|---|
| Transport format | `ImportEnvelope`, `ImportRecord`, `RECORD_KINDS` | `src/lib/ingest/envelope.ts` |
| Ranges, reject-not-clamp | `validate.ts` | `src/lib/ingest/validate.ts` |
| Merge, dedupe, conflicts | `plan()`, `MACHINE_ONLY` | `src/lib/ingest/plan.ts` |
| One write, one undo step | `replaceAll(next, { stamp: true })` | `src/store.tsx` |
| A reader that maps samples to days | the Apple adapter (sleep by wake day, never sum across sources) | `src/lib/health/aggregate.ts`, `hk.ts` |
| Preview, confirm, apply UI | `useHealthImport` + `AppleHealthCard` (Cell rows, one stage at a time) | `src/components/settings/` |
| A server secret in a function | `api/feedback.ts` (`GITHUB_TOKEN` from `process.env`) | `api/feedback.ts` |
| Signed-in user, server rows | Supabase `journals` table under forced RLS | `src/lib/supabase.ts` |
| Egress rule | `forEgress` strips the cycle log from every send | `src/lib/cyclePrivacy.ts`, `egress.contract.test.ts` |
| CSP drift check | every fetched host must be in `connect-src` | `src/lib/csp.contract.test.ts`, `vercel.json` |

The Apple Health import (`docs/import/apple-health.md`) is already transport
(a): it is the model every other file import copies.

---

## 2. Transport options

| | (a) File import | (b) OAuth, poll on open | (c) Webhook + queue | (d) Aggregator |
|---|---|---|---|---|
| How data arrives | user picks an export file | app asks the provider API when it opens | provider calls our function when the device syncs | aggregator calls our function, one format for all |
| What "live" means | never; as fresh as the last export | **on open**, plus a Refresh row | **minutes** after the ring or watch syncs to its phone app | minutes, same as (c) |
| Account needed | none | provider developer app (owner) | provider app + Supabase sign-in | aggregator contract |
| Server code | none | one token function | token function + webhook function + a table | webhook function + a table |
| Where the token lives | no token | browser (`localStorage`) or server, see §4 | server only (Supabase) | aggregator |
| Cost | free | no API fee at any provider checked; Oura needs a membership, Strava may need a subscription | free + Supabase free tier | paid, see `providers.md` |
| Privacy | nothing leaves the device | health data goes provider to browser; a proxy function sees it in transit | health data is stored on our server until drained | a third company stores it |
| Works with no sign-in | yes | yes | no | no |

### (a) File import

Provider export (Google Takeout, Oura export, Garmin bulk export, Apple
`export.zip`) is read in the browser by a pure parser. Same path as the Apple
card. This is the floor every provider gets first, because it needs no account,
no review and no secret, and because it backfills years of history that an API
often will not page back to.

### (b) OAuth, then poll on open

```
Settings row "Connect Oura"
  -> provider /authorize  (state + PKCE verifier kept in sessionStorage)
  -> back to https://<app>/?health=oura&code=...
  -> POST /api/health-token  { provider, code, verifier }   (function adds client_secret)
  <- { access_token, expires_at, refresh_token? }
App open, or Refresh row:
  -> GET provider API for days since lastSyncedDay - 2   (browser direct only for Withings and Strava, which send CORS headers; Oura, Whoop, Polar, Google go through /api/health-proxy)
  -> adapter -> ImportRecord[] -> validate -> plan -> preview or auto-apply (§5)
```

| Rule | Why |
|---|---|
| Re-fetch the last 2 days every time | rings rescore last night's sleep after the morning sync; a value that changes is an update, not a duplicate (§3) |
| Exchange the code in a function even when the provider supports PKCE without a secret | most providers here require the secret on the token call; one function shape for all keeps the CSP and the env list short |
| One function, `provider` in the body | Vercel bills and limits per function; a function per provider grows the count for no reason |
| The proxy forwards a bearer token and one allow-listed path per provider | an open proxy is a free relay for anyone; the allow-list is the security boundary |
| The `redirect_uri` is the app origin, not the function | the app must hold `state` and the verifier; a function redirect needs a cookie and a second hop |

### (c) Webhook into a function, queue in Supabase

```
Device syncs to its phone app -> provider -> POST /api/health-hook?provider=oura
  verify signature or verification token; answer 2xx fast
  fetch the changed day with the user's server-held token
  insert into health_inbox (user_id, provider, day, payload, received_at)
App open (or Supabase realtime while open):
  select from health_inbox where user_id = me
  -> adapter -> plan -> apply -> delete the drained rows
```

| Rule | Why |
|---|---|
| The function never writes `journals` | the journal has one write path, the client `replaceAll`; a server merge is a second planner that will drift from `plan.ts` |
| The inbox holds provider payloads, drained and deleted | the queue is transport, not a store; `docs/engineering/DATA-STORE-DECISION.md` keeps `localStorage["bujo:data"]` canonical |
| No cycle or temperature type is ever subscribed on this path | `cyclePrivacy.ts` promises the cycle log is "never uploaded, synced, or sent to us"; a server inbox holding cycle data falsifies that sentence. Cycle data comes by (a) or browser-direct (b) only |
| Refresh tokens live in a table only the service role reads | a webhook needs a token when no browser is open; RLS must keep it out of every client query |
| Google Health API notifications are pointers, not data | the hook fetches the changed interval itself; the payload carries `healthUserId`, `dataType` and intervals only |

**iPhone on this path.** HealthKit has no web API, but the Health Auto Export
app (Premium) POSTs JSON to a URL with a custom header on a background
schedule. Point it at `/api/health-hook?provider=hae` with a per-user bearer
secret and it is transport (c) with no OAuth at all: the closest thing to
"live" an iPhone can give a web app. Freshness is whatever iOS background
refresh allows; the vendor publishes no interval.

### (d) Aggregator

Same shape as (c), with one vendor's webhook in place of N. Trades provider
setup for a monthly bill and a third data processor. See `providers.md` for
prices; for one user none of them is free at the tier that includes the
providers this app wants.

---

## 3. Idempotency and the user's values

The rules from `ingest-architecture.md` §3 hold unchanged. What a network
source adds:

| Rule | How |
|---|---|
| **Importing the same day twice never duplicates** | day-keyed fields are `(date, field)` slots: same value is a no-op. Workouts carry `Workout.src`, built by `srcKey()`, so a re-import updates the row in place |
| A provider workout id is usable as `key` when the provider promises it is stable | Oura, Whoop, Strava, Google Health API ids are API ids, not re-minted on export. `srcKey` gains a branch per source; the Apple rule (derived key) stays |
| Each provider gets its own `SOURCE_CODE` | two providers recording the same run produce two `src` keys. That is a real duplicate the planner cannot see; the fix is §3.1, not a looser key |
| **Never overwrite a value the user typed without asking** | `plan()` makes it a conflict, default keep yours. Auto-apply (§5) applies only plans with **zero conflicts**; any conflict waits for the preview |
| Machine-only fields update silently | `MACHINE_ONLY` (`steps`, `restingHR`, `activeKcal`) has no UI writer. A ring that rescores resting HR overwrites the old ring value with no prompt |
| A rescored `sleep` is not machine-only | a person can type sleep hours. If the stored value came from the same provider it is an update; if a human typed it, a conflict. That needs per-field provenance the schema does not have, see §6 |

### 3.1 One source per field

Two connected providers both send steps. Summing them double-counts (the Apple
adapter already refuses to sum a phone and a watch). Rule: **one provider owns
each field**, chosen in Settings, default the first connected. A second
provider's value for an owned field is dropped and counted in the preview
("Fitbit steps ignored: Oura owns steps").

---

## 4. Tokens and secrets

| Item | Lives in | Never in |
|---|---|---|
| Client id | Vercel env, also safe in the bundle | n/a |
| Client secret | Vercel env (`OURA_CLIENT_SECRET` and so on), read in `api/` only | the bundle, `.env.local` committed, a log line |
| Access token, path (b) | browser `localStorage` key `bujo:health:<provider>` | the journal (`bujo:data`), any backup or export |
| Refresh token, path (b) | browser, same key; or server if (c) is on | the journal, any backup |
| Refresh token, path (c) | Supabase table, service-role only | any table a client can select |

Traps this table answers:

- A token stored inside `JournalData` would ride every sync and every backup
  file. `downloadBackup` (`settings/download.ts`) exports the journal; a token
  key outside `bujo:data` stays out.
- "Erase everything" sweeps by prefix (`bujo:`), so `bujo:health:*` is erased
  with it. Before the sweep it revokes each grant at the provider
  (`disconnectAll`, 4 second limit, never blocks the erase), and the summary
  names any provider it could not reach (DATA-5).
- Gitignore any local copy of a credential file in the same edit that creates
  it (global rule).

---

## 5. When an import applies itself

| Plan says | Path (a) | Paths (b) (c) (d) |
|---|---|---|
| Only new values and machine-only updates | preview, then Import | **apply silently**, one undo step, a toast "Oura: 2 days updated · Undo" |
| Any conflict with a typed value | preview | preview waits behind a row "Oura has 1 change for you" |
| Any rejected record | preview shows the skip count | apply the rest, keep the rejected count on the row |
| Projected size over 80% of quota | refuse | refuse, say so on the row |

Silent apply is the only new behaviour. It is safe for the same reason the
pipeline is: the plan is pure, the apply is one write, and undo is one step.

**As built for Oura (2026-12-23), the conflict row is simpler than this
table.** A plan with conflicts still applies its other values, because
`plan.next` never contains a conflicted value: the planner keeps yours. The
row then says "N kept yours". There is no "take Oura's value" preview yet.
Known cost: `sleep` is not machine-only and the schema has no per-field
provenance (§3), so when Oura rescores a night it already imported, the new
value is a conflict against Oura's OLD value and the old one stays. Steps,
resting HR and active calories are machine-only and do update.

---

## 6. Data mapping

Journal fields that exist today (`src/lib/types.ts`): `DailyMetric` has
`sleep` (hours), `mood`, `stress`, `energy`, `steps`, `restingHR`,
`activeKcal`, `calories`, `protein`, `carbs`, `fat`. `Workout` has `activity`,
`durationMin`, `distanceKm`, `calories`, `rpe`, `src`. `BodyMetric` has
`weight`, `bodyFat`, `measurements`. `CyclePoint` has `temp` (BBT, user unit),
`flags`. `Fast` has `start`, `end`.

### 6.1 Has a home

| Provider data | Journal field | Envelope kind | Notes |
|---|---|---|---|
| Total sleep (Oura, Whoop, Google Health API, Garmin, Withings, Polar, Health Auto Export) | `DailyMetric.sleep` | `metric` | hours, 1 dp, **wake day** (D1). Stages dropped (D8) |
| Steps | `DailyMetric.steps` | `metric` | machine-only; one owner per field (§3.1) |
| Resting heart rate | `DailyMetric.restingHR` | `metric` | integer bpm; Oura "lowest HR" is not resting HR, map `average`/`resting` only |
| Active calories | `DailyMetric.activeKcal` | `metric` | never into `calories`, which is food eaten |
| Workouts / activities | `workouts[]` | `workout` | activity via an explicit per-provider map; unmapped is **rejected**, not `other` |
| Weight | `BodyMetric.weight` | `body` | envelope carries `weightKg`; planner converts to `settings.weightUnit` |
| Body fat | `BodyMetric.bodyFat` | `body` | percent; Withings sends a fraction-free percent, Health Connect a percent |
| Menstrual flow, period start (Garmin, Health Auto Export, Apple file; Google Health API is write-only for it) | `CyclePoint.flags` | `cycle` | only when `settings.cycleTrackerEnabled`; never through path (c) |
| Basal body temperature (absolute, from a thermometer app) | `CyclePoint.temp` | `cycle` `tempC` | absolute degrees only, see the trap below |
| Nutrition totals (Google Health API nutrition, Health Auto Export) | `DailyMetric.calories/protein/carbs/fat` | `metric` | typed by a person too, so conflicts apply |
| Self-reported mood (Health Connect has none; Apple State of Mind) | `DailyMetric.mood` | `metric` | scale differs per source; map only with a stated formula |

> **Trap: ring "temperature" is a deviation, not a temperature.** Oura's
> `temperature_deviation` and Google Health's sleep temperature derivations
> are offsets from a personal baseline, in degrees relative to nothing the app
> stores. Whoop's `skin_temp_celsius` is absolute but it is SKIN, not basal
> body temperature. `CyclePoint.temp` is an absolute basal
> reading. Writing a deviation of `+0.3` into it passes no range check that
> matters and plots as a 0.3 degree temperature. The validator's 30 to 45 range
> rejects it, which is correct; do not "fix" it by widening the range.

### 6.2 No home today

| Provider data | Sources | Suggested home | Decision needed |
|---|---|---|---|
| HRV (rMSSD nightly) | Oura, Whoop, Google Health, Garmin, Polar | `DailyMetric.hrv` (ms) | D2 rejected it while nothing read it. A ring user wants it first. Needs a reader (a Body card) in the same branch |
| Readiness / recovery / body battery score | Oura readiness, Whoop recovery, Garmin body battery, Polar Nightly Recharge | `DailyMetric.readiness` (0 to 100) with `readinessSource` | scores are proprietary and not comparable across vendors; store with the source or not at all |
| Sleep score | Oura, Google Health, Garmin | none | the app already has `sleep` hours; a second sleep number invites two that disagree |
| SpO2 | Oura, Google Health, Garmin, Withings | none | out of scope by D8 (clinical family) |
| Skin temperature deviation | Oura, Whoop, Google Health | `DailyMetric.tempDev` | only if a Cycle chart reads it; never into `CyclePoint.temp` |
| Respiratory rate | Oura, Whoop, Google Health | none | nothing reads it |
| Strain / training load | Whoop strain, Garmin load, Polar | none | proprietary score; `Workout.rpe` is the app's own effort scale |
| Heart rate series, GPS routes | all | none, never | one year of HR samples is larger than the whole ten-year journal |
| Fasting windows | no provider here exposes them | `Fast` already exists | nothing to map |

**Any field in 6.2 is a storage format change.** It is additive (no
`SCHEMA_VERSION` bump, `migrate()` passes unknown keys) but it is still a
promise every sync target and export carries. It needs the `data-engineer`
agent's review before it ships, in the same branch as the card that reads it.

---

## 7. Failure modes a network adds

| # | Failure | What happens | Data at risk |
|---|---|---|---|
| 1 | Token expired, refresh fails | the row says "Reconnect Oura"; nothing is fetched | none |
| 2 | Provider rescores last night | 2-day re-fetch sees a new value; machine-only updates, typed values conflict | none |
| 3 | Provider down or rate limited | keep `lastSyncedDay`; retry on next open; never a partial apply | none, the plan is all or nothing |
| 4 | CSP missing the provider host | fetch blocked **in production only**; `vite preview` sends no headers | the feature silently does nothing. `csp.contract.test.ts` catches it if the host is a literal in a fetching file |
| 5 | Webhook replayed | same payload, same day, same values; the plan is all no-ops | none |
| 6 | Webhook forged | signature or verification token rejected before any fetch | none if verified; a forged unverified hook can only trigger a fetch with the real token, never write a value |
| 7 | Two providers, one field | §3.1 owner rule | double counting if the rule is skipped |
| 8 | Disconnect | delete local tokens, revoke at the provider, delete inbox rows; imported values stay, they are the user's journal | none; provider terms may require deleting cached raw payloads, which the inbox drain already does |
| 9 | The provider shuts the API (Google Fit, 2026) | adapter stops working; file import (a) still reads old exports | none stored; a dead adapter is deleted, not left behind a flag |

---

## 7a. Terms that collide with a journal

A journal keeps history forever. Three providers' terms say otherwise. Read
`providers.md` for the citations; the design consequence is here.

| Provider | Term | Consequence |
|---|---|---|
| Strava | cache no longer than 7 days; no AI use, including a model's context window; delete within 30 days of revoke | **Do not build.** The app's voice and coach features read the journal, and a stored Strava activity would sit in it. Strava activities reach the journal through the watch's own source (Garmin, Apple) instead |
| Whoop | no databases or permanent copies of Whoop data; no AI training; delete when access ends | storing recovery and sleep in the journal is a permanent copy. Build only after the owner reads the terms and accepts the risk, or keep Whoop values display-only and unstored |
| Google Health API | Limited Use; store at the granularity collected | daily totals derived from minute data may be read as a breach; the journal stores days. Open question, see `README.md` |

## 8. Build order

| # | Branch | Ships | Live means | Why this position |
|---|---|---|---|---|
| 1 | `feat/import-oura-file` or the provider the owner wears | file parser + Data row | on export | no account, no secret; proves the mapping and the fixture test |
| 2 | `feat/health-oauth-oura` | `api/health-token.ts`, Connect row, poll on open | on open | Oura has no review below 10 users, PKCE, a 30-day token and webhooks about 30 seconds after the phone syncs; it needs the proxy (no CORS) and a membership |
| 3 | `feat/health-garmin-personal` | Garmin Personal API key flow through the same token function | on open | self-serve, no review, pull only; a 24-hour token minted from a key the owner creates, so the function holds the key |
| 4 | `feat/health-webhook` | `api/health-hook.ts`, `health_inbox`, drain on open; Health Auto Export and Oura first | minutes | only after (b) works; needs Supabase sign-in and the server-token table, reviewed by `data-engineer` |
| 5 | Health Connect / Samsung | a native or PWA bridge is required, see `providers.md` | n/a | no web API exists; not buildable inside this app alone |

The provider order and the reasons are in `README.md`.
