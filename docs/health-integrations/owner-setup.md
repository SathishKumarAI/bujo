# Health integrations: owner setup

**Only the owner can do these steps.** Each one creates an account, accepts a
provider's terms, or handles a secret. Claude does not create accounts and
does not enter or read secrets. When a step is done, write the date in the
"Done" column so the next session knows the branch can be tested.

Placeholders: `<app>` is the production origin (for example
`https://bujo.vercel.app`), `<dev>` is `http://127.0.0.1:5199`.

---

## 0. Once, for every OAuth provider

| # | Step | Done |
|---|---|---|
| 0.1 | Decide which device you actually wear. Build that one first; every other provider waits | |
| 0.2 | Have a privacy page URL ready (`<app>/?view=help` section or a page in the repo). Oura, Whoop, Withings, Strava and Google ask for one | |
| 0.3 | In Vercel: Project › Settings › Environment Variables. Add each `<PROVIDER>_CLIENT_ID` and `<PROVIDER>_CLIENT_SECRET` below to **Production** and **Preview**. Never paste a secret into a chat, an issue, a commit or `.env.local` that is tracked | |
| 0.4 | Locally, put the same names in `.env.local` (already gitignored). Check: `git check-ignore .env.local` prints the path | |
| 0.5 | After any env change, redeploy (`scripts/ship.sh` or a push). Functions read env at deploy time | |
| 0.6 | For transport (c) only: Supabase sign-in works on `<app>` (`docs/auth/google-oauth-setup.md`) | |

Redirect URIs to register at every provider (exact strings, no trailing
slash difference):

| Use | URI |
|---|---|
| Production | `<app>/?health=<provider>` or the provider's required exact path; record the one you register here |
| Local dev | `http://127.0.0.1:5199/?health=<provider>` (some providers refuse `http`; then test on a Preview deploy) |

---

## 1. Oura (recommended first networked source)

| # | Step | Done |
|---|---|---|
| 1.1 | Sign in at the Oura developer portal with the account that owns the ring (see `providers.md` for the current URL) | |
| 1.2 | Create an API application. Name, description, privacy URL (0.2), redirect URIs (above) | |
| 1.3 | Scopes: `daily` and `workout`, exactly what the app asks for (`src/lib/import/providers.ts`). Add others only when a mapped field needs them | |
| 1.4 | Copy client id and secret into Vercel as `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` (these exact names; `api/health-token.ts` reads them). Redeploy | |
| 1.4a | Redirect URIs to register: `<app>/?health=oura` and, for a Preview deploy, that deploy's origin plus `/?health=oura`. Local dev cannot test it: `vite` serves no `api/` function | |
| 1.4b | Check: Settings › Data › Connected devices shows "Connect Oura". Before the keys are in Vercel the row (and, with no provider set up, the whole group) is not shown | |
| 1.5 | Webhooks (transport c only): register `<app>/api/health-hook?provider=oura` and a verification token as `OURA_WEBHOOK_TOKEN` | |
| 1.6 | Keep an active Oura membership: Gen3 and later rings without one cannot read data through the API | |

## 2. Whoop

Read the Whoop API terms first (no permanent copies of Whoop data). Do not
start unless you accept that, see `architecture.md` §7a.

| # | Step | Done |
|---|---|---|
| 2.1 | Create a developer account and a team in the Whoop developer dashboard | |
| 2.2 | Create an app: redirect URIs, scopes `read:recovery read:cycles read:sleep read:workout read:profile offline` | |
| 2.3 | `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` in Vercel | |
| 2.4 | Webhooks (c): set the webhook URL `<app>/api/health-hook?provider=whoop`; the signature uses the client secret | |

## 3. Google Health API (Fitbit and Pixel Watch data)

The Fitbit Web API is off since 2026-11-02. This replaces it.

| # | Step | Done |
|---|---|---|
| 3.1 | Google Cloud console: create a project (or reuse the one for Drive sign-in, but a separate project keeps restricted scopes away from the sign-in screen) | |
| 3.2 | Enable the Google Health API | |
| 3.3 | OAuth consent screen: External, add yourself as a test user with a **personal** Google account (not Workspace) | |
| 3.4 | Create an OAuth client of type **Web application**, redirect URIs as above | |
| 3.5 | Scopes: `googlehealth.sleep.readonly`, `googlehealth.activity_and_fitness.readonly`, `googlehealth.health_metrics_and_measurements.readonly` | |
| 3.6 | `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET` in Vercel | |
| 3.7 | Know the cost of Testing mode: the refresh token dies after **7 days**, so you reconnect weekly. Leaving Testing needs Google's restricted-scope review. Decide which you accept (open question in `README.md`) | |
| 3.8 | Webhooks (c): register a subscriber endpoint `<app>/api/health-hook?provider=google` with an auth header secret `GOOGLE_HEALTH_HOOK_SECRET` | |

### How to switch on Google Health

Built on branch `feat/health-google` (code and fixture tests only). Do these
in order. Each step is yours; Claude does not create the project or see the
secret.

1. Google Cloud console: create a new project, for example `bujo-health`.
   Do not reuse the Drive sign-in project: Health scopes are Restricted and
   would put the Drive consent screen under the same review.
2. APIs and Services, Library: search "Google Health API" and enable it.
3. OAuth consent screen (Google Auth Platform): User type **External**,
   publishing status **Testing**. App name, your support email, and the
   privacy page URL (0.2).
4. Data access: add exactly these three scopes, all read only. Google marks
   all three Restricted:
   - `https://www.googleapis.com/auth/googlehealth.sleep.readonly`
   - `https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly`
   - `https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly`

   Do not add `reproductive_health`: menstrual data is write only in the API,
   and the app never reads cycle data through a server.
5. Audience, Test users: add yourself with a **personal** Google account
   (gmail.com), the one your Fitbit or Pixel Watch syncs to. A Workspace
   account is refused as a test user.
6. Clients: create an OAuth client of type **Web application**. Authorized
   redirect URIs, exact strings:
   - `<app>/?health=google-health`
   - for a Preview deploy, that deploy's origin plus `/?health=google-health`

   Local dev cannot test it: `vite` serves no `api/` function. Leave
   "Authorized JavaScript origins" empty; the browser only navigates.
7. Copy the client id and secret into Vercel as `GOOGLE_HEALTH_CLIENT_ID`
   and `GOOGLE_HEALTH_CLIENT_SECRET` (Production and Preview). These names do
   not clash with Drive sync, which takes its client id in the app, not from
   Vercel (`docs/engineering/GOOGLE_DRIVE.md`). Redeploy.
8. Check: Settings, Data, Connected devices shows "Connect Google Health".
   Before the keys are in Vercel the row is not shown. Tap it, accept on Google's page (it warns that the app
   is unverified; that is Testing mode), and the app fetches 30 days.
9. Every 7 days the refresh token dies while the app is in Testing. The row
   then says "Connect again (Google asks every 7 days while the app is in
   testing)". Tap it. Leaving Testing needs Google's restricted-scope
   security review (README Q2).

After the first real fetch, tell the next session whether the row said
"Nothing new" or a count, and any `skipped` number: three request shapes are
unverified (see `providers.md`, Google Health API, "Built").

## 4. Garmin

| # | Step | Done |
|---|---|---|
| 4.1 | Personal API (self-serve, personal use only): in Garmin Connect on the web, Settings, create a Personal API key. Pick the longest expiry (365 days) and write the expiry date here | |
| 4.2 | Put the key in Vercel as `GARMIN_PERSONAL_API_KEY`. It is a long-lived secret: never in the bundle, never in a chat | |
| 4.2a | Make a long random passphrase (a password manager, 24 characters or more) and put it in Vercel as `GARMIN_OWNER_PASSPHRASE`. The function is public: without this check any visitor could mint a token from your key and read your Garmin data | |
| 4.3 | Set a calendar reminder for the key's expiry; the app cannot renew it | |
| 4.4 | Until 4.1 is done, use the Garmin Connect data export (Account, Export your data) for file import | |
| 4.5 | Business Health API (push webhooks, backfill): only if the personal tier is not enough. It needs an application and Garmin's approval | |

### How to switch on Garmin

1. Do 4.1, 4.2 and 4.2a, then redeploy. Local dev cannot test it: `vite`
   serves no `api/` function.
2. Open Settings › Data › Connected devices. The Garmin row changes from "Not
   set up" to a Passphrase field and "Connect Garmin".
3. Type the passphrase from 4.2a and tap Connect Garmin. The function checks
   it, mints a 24-hour token from the key, and the app fetches the last 30
   days.
4. After that it fetches on every open, at most every 30 minutes. When the
   token expires the app sends the stored passphrase again; there is no
   refresh token.
5. Disconnect forgets the token and the passphrase on this device. To stop
   all access, delete the key in Garmin Connect.

**Not verified until a real key answers** (each is a `shortcut:` in the code):
the data host and paths (`/wellness-api/rest/dailies`, `sleeps`,
`activities` on `personal.connectapi.garmin.com`), the window parameters
(`uploadStartTimeInSeconds`, `uploadEndTimeInSeconds`; the Health API caps one
call at 24 hours, which would refuse a 30-day backfill), the reply field
names, and the token reply's field names. Garmin publishes only the token
call; the Swagger page did not render. On the first real fetch, compare one
reply with `src/lib/import/fixtures/garmin-week.json` and fix
`garmin.ts`, `providers.ts` and `api/health-token.ts` together.

| Garmin | Journal field |
|---|---|
| `sleeps` deep + light + REM seconds (else duration less awake) | `DailyMetric.sleep` (hours, 1 dp), Garmin's `calendarDate` |
| `dailies.restingHeartRateInBeatsPerMinute` | `DailyMetric.restingHR` (never min or average) |
| `dailies.steps` | `DailyMetric.steps` |
| `dailies.activeKilocalories` | `DailyMetric.activeKcal` (BMR dropped) |
| `activities` (walking, running, cycling, swimming, hiking, rowing, yoga, HIIT, strength, pickleball) | `workouts[]`, `src` `gm:<summaryId>`; any other kind is dropped and counted |
| HRV, body battery, stress, sleep score, SpO2, respiration, heart-rate samples, women's health | **no home**; dropped and counted, or not fetched |

## 5. Withings

| # | Step | Done |
|---|---|---|
| 5.1 | Create an application in the Withings developer dashboard (public API) | |
| 5.2 | Callback URI as above; `WITHINGS_CLIENT_ID`, `WITHINGS_CLIENT_SECRET` in Vercel | |
| 5.3 | Notifications (c): the callback URL must answer Withings' check before it is accepted | |

## 6. Polar

| # | Step | Done |
|---|---|---|
| 6.1 | Register a client at Polar AccessLink admin with your Polar Flow account | |
| 6.2 | Redirect URL as above; `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET` in Vercel | |

## 7. Strava

**Not recommended**: Strava's terms forbid caching longer than 7 days and any
AI use, which a journal with a coach feature breaks. Steps kept for reference.

| # | Step | Done |
|---|---|---|
| 7.1 | Strava › Settings › My API Application: create the app, Authorization Callback Domain = your production host only (Strava takes a domain, not a path) | |
| 7.2 | `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` in Vercel | |
| 7.3 | Webhooks (c): one subscription per app, verify token `STRAVA_VERIFY_TOKEN` | |

## 8. iPhone: Health Auto Export (no OAuth)

| # | Step | Done |
|---|---|---|
| 8.1 | Install Health Auto Export on the iPhone and buy Premium (needed for automatic REST pushes) | |
| 8.2 | Generate a long random secret yourself (a password manager) and add it to Vercel as `HAE_INGEST_SECRET` | |
| 8.3 | In the app: Automations › REST API, URL `<app>/api/health-hook?provider=hae`, header `Authorization: Bearer <the secret>`, format JSON, one automation per data type you want (sleep, steps, resting HR, workouts) | |
| 8.4 | Without Premium or a server: keep using Settings › Data › Apple Health with `export.zip`. It already ships | |

## 9. Android: Health Connect and Samsung Health

No web API exists. Nothing to set up for this app. If wanted later, it needs a
native Android companion (or a third-party bridge such as HCGateway) that
posts to the same hook as 8.3. Samsung Health can write into Health Connect.

---

## After setup, tell the next session

| Say | So it can |
|---|---|
| Which provider, and the date its steps are done | pick the branch in `README.md` |
| The exact redirect URI registered | match it in the function |
| Testing mode or verified (Google) | plan around the 7-day token |
