# Health integrations

**Connect the one device the owner wears, directly, through one small Vercel
function. Do not pay an aggregator.** Every provider becomes one more adapter
in front of `lib/ingest`, the pipeline the Apple Health import already uses,
so a live source can never duplicate a day or overwrite a typed value.

Researched 2026-12-23. Nothing here is built yet; the Apple Health file import
(`docs/import/apple-health.md`) is the only health source that ships.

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

## Change to file (when the code exists)

| Change | File |
|---|---|
| A provider payload to journal records | `src/lib/import/<provider>.ts` (pure) |
| Record kinds, source codes, `srcKey` | `src/lib/ingest/envelope.ts` |
| Ranges, merge, conflicts | `src/lib/ingest/validate.ts`, `plan.ts` |
| The Settings › Data row | `src/components/settings/DataTab.tsx`, a card beside `AppleHealthCard.tsx` |
| Token exchange and the proxy | `api/health-token.ts`, `api/health-proxy.ts` |
| Webhook receiver | `api/health-hook.ts` |
| Allowed hosts | `vercel.json` `connect-src`, checked by `src/lib/csp.contract.test.ts` |
| A new stored field (HRV, readiness) | `src/lib/types.ts`, only after `data-engineer` review |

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
