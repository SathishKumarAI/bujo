# Health integrations

**Connect the one device the owner wears, directly, through one small Vercel
function. Do not pay an aggregator.** Every provider becomes one more adapter
in front of `lib/ingest`, the pipeline the Apple Health import already uses,
so a live source can never duplicate a day or overwrite a typed value.

Researched 2026-12-23. Built so far: the Apple Health file import
(`docs/import/apple-health.md`) and **Oura over OAuth** (branch
`feat/health-oura`, code and fixture tests only), and **Google Health
over OAuth** (branch `feat/health-google`, the same function). Oura switches
on when the owner puts its keys in Vercel; see "How to switch on Oura" below.
Google Health: `owner-setup.md`, "How to switch on Google Health". The
**Garmin Personal API** (a key held by the function, branch
`feat/health-garmin`): `owner-setup.md`, "How to switch on Garmin".

## Recommendation

| # | Build | "Live" means | Why this order |
|---|---|---|---|
| 1 | **Oura**, OAuth (PKCE) + `api/health-token.ts` + an allow-listed proxy, poll on open | on open; Oura has the data about 30 s after the phone syncs | no review under 10 users, documented API, readiness, HRV and sleep; needs a membership and a proxy (no CORS) |
| 2 | **Garmin Personal API**, same function, key held server-side | on open | self-serve and made for personal use; a 24-hour token from a key the owner creates; pull only |
| 3 | **Google Health API** (Fitbit, Pixel Watch), same function | on open | the only Google path left; Testing mode kills the refresh token every 7 days until a restricted-scope review |
| 4 | **Webhooks + Supabase inbox**, starting with **Health Auto Export** (iPhone) and Oura | minutes after the device syncs | the only "data transmission" kind of live; needs sign-in, a server token table and a `data-engineer` review |
| 5 | Withings, Polar | on open | same function; build only if the owner owns one |

Do not build: Google Fit (closed to new apps), Fitbit Web API (off since
2026-11-02), Strava (7-day cache limit and an AI ban in its terms), Whoop
(terms forbid permanent copies), Samsung Health and Health Connect (no web
API), any aggregator ($299 to $499 a month, and still an iOS app for Apple).

Which of 1 to 3 goes first depends only on which device the owner wears. If
it is an iPhone with no ring, step 4 with Health Auto Export is the first
live source and the existing `export.zip` import is the backfill.

## Where to look

| Question | Doc |
|---|---|
| What does provider X allow: auth, data, limits, cost, terms, with sources | `providers.md` |
| How data moves: file, OAuth poll, webhook, aggregator; tokens; auto-apply | `architecture.md` §2, §4, §5 |
| Which provider field lands in which journal field, and which have no home | `architecture.md` §6 |
| Why importing twice never duplicates, and why a typed value is never overwritten | `architecture.md` §3, then `docs/import/ingest-architecture.md` §3 |
| Which terms stop a journal from storing a provider's data | `architecture.md` §7a |
| What the owner must do: accounts, keys, redirect URIs, review | `owner-setup.md` |
| How to build one importer end to end | `.claude/skills/health-import/SKILL.md` |

## Change to file

| Change | File |
|---|---|
| A provider payload to journal records | `src/lib/import/<provider>.ts` (pure); Oura is `oura.ts` |
| Which Google Health field fills which journal field; the exercise type map | `src/lib/import/google-health.ts` |
| Google Health's list filters and daily roll-up bodies (built server side) | `api/health-token.ts` `googleUpstream`, `GOOGLE_FILTER` |
| The provider registry: name, scopes, authorize URL, API paths, env names, fields filled | `src/lib/import/providers.ts` |
| PKCE, the OAuth return, token storage and refresh, the GETs | `src/lib/import/connect.ts`, `healthReturn.ts` |
| Parse, validate, plan, fetch on open, the row's status line | `src/lib/import/sync.ts` |
| Record kinds, source codes (`oura` is `ou`), `srcKey` | `src/lib/ingest/envelope.ts` |
| Ranges, merge, conflicts | `src/lib/ingest/validate.ts`, `plan.ts` |
| The Settings › Data rows ("Connected devices") | `src/components/settings/HealthConnectCard.tsx`; the write is `useHealthConnect.ts` |
| Token exchange, refresh, revoke AND the allow-listed GET proxy (one function) | `api/health-token.ts`; tests `api/_health-token.test.ts` |
| Webhook receiver | `api/health-hook.ts` (not built) |
| Allowed hosts | `vercel.json` `connect-src`, checked by `src/lib/csp.contract.test.ts`. Oura adds none: the browser calls only `/api/health-token` |
| A new stored field (HRV, readiness) | `src/lib/types.ts`, only after `data-engineer` review |
| Garmin: the parser, the key and passphrase check, the passphrase field on the row | `src/lib/import/garmin.ts`; `mint` in `api/health-token.ts`; `HealthConnectCard.tsx` (`auth: 'key'`). Switch-on steps: `owner-setup.md` §4 |

The proxy is not a second function (`api/health-proxy.ts` in the first draft
of this table): GET on `api/health-token.ts` is the proxy, POST is the token
call. One function, one copy of the allow-list.

## How to switch on Oura

1. Do `owner-setup.md` §1: an Oura API application with redirect URI
   `<app>/?health=oura` and scopes `daily workout`.
2. In Vercel, add `OURA_CLIENT_ID` and `OURA_CLIENT_SECRET` to Production and
   Preview. Redeploy.
3. Open Settings › Data › Connected devices. The Oura row changes from "Not
   set up" to "Connect Oura".
4. Tap Connect Oura, accept on Oura's page. The app returns, exchanges the
   code and fetches the last 30 days.
5. After that it fetches on every open, at most every 30 minutes, re-reading
   the last 2 days. "Fetch now" fetches at once.

What Oura fills, and what it cannot:

| Oura | Journal field |
|---|---|
| `sleep` (type `long_sleep`) `total_sleep_duration` | `DailyMetric.sleep` (hours, 1 dp), Oura's own `day` |
| `sleep` (type `long_sleep`) `average_heart_rate` | `DailyMetric.restingHR` (overnight average; never `lowest_heart_rate`) |
| `daily_activity.steps` | `DailyMetric.steps` |
| `daily_activity.active_calories` | `DailyMetric.activeKcal` |
| `workout` (walking, running, cycling, swimming, hiking, rowing, yoga, hiit, strength_training, pickleball) | `workouts[]`, `src` `ou:<oura id>`; any other kind is dropped and counted |
| HRV, readiness, sleep score, temperature deviation, SpO2, heart-rate samples, naps | **no home**; not fetched or dropped and counted. A field for any of them is a storage change (`architecture.md` §6.2) |

## Open questions for the owner

| # | Question | Default if no answer |
|---|---|---|
| Q1 | Which device do you wear every day: Oura, Garmin, Fitbit or Pixel, Whoop, Apple Watch, other? | build nothing networked until answered; file import only |
| Q2 | Google Health: accept reconnecting every 7 days (Testing mode), or apply for the restricted-scope review? | Testing mode |
| Q3 | Should HRV and a readiness score get journal fields (a storage change)? | no, until a card reads them |
| Q4 | Webhooks put health data on our Supabase until the app drains it. Accept that, cycle data excluded? | no webhooks; poll on open |
| Q5 | Whoop: accept its "no permanent copies" term, or skip Whoop? | skip |
| Q6 | Google Health terms ask to store data "at the granularity collected"; the journal stores days. Accept the reading that daily values are fine? | ask before building 3 |
| Q7 | Vercel plan: Hobby limits cron to once a day and caps function count. Stay on Hobby? (not verified in this research) | stay; poll on open needs no cron |
