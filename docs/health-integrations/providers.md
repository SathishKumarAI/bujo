# Health data providers: what each one allows

**No provider lets a browser-only app hold a refresh token, so every
networked source needs one small Vercel function. Oura, the Garmin Personal
API and the Google Health API are open to a single personal user with no
review. Google Fit and the Fitbit Web API are gone. Apple Health, Health
Connect and Samsung Health have no web API at all.**

Every claim below carries the URL it came from. All pages were read on
**2026-12-23**. Health APIs change often (two shut down in 2026): re-read the
provider's page before building, and update the date here when you do.
"Not verified" means the page did not say, not that the answer is no.

CORS results come from real requests sent with a foreign `Origin` header on
2026-12-23. Most hit error paths, so read them as strong evidence, not proof.

---

## 1. Comparison

| Provider | Status 2026-12 | Auth | Browser only? | Data that maps here | Freshness | Limits | Cost | Single user OK? |
|---|---|---|---|---|---|---|---|---|
| Google Fit REST | **closed to new apps** since 2024-05-01 | n/a | n/a | n/a | n/a | n/a | n/a | **No** |
| Health Connect | Android on-device only | Android permissions, no OAuth | **No** (needs an Android app) | sleep, steps, HR, workouts, weight, cycle | on device | n/a | free | only with a native app |
| Fitbit Web API | **off since 2026-11-02** (HTTP 410) | n/a | n/a | n/a | n/a | n/a | n/a | **No** |
| Google Health API | stable `v4` | Google OAuth, Web client + secret | No: secret on token call | sleep, steps, resting HR, HRV, weight, body fat, workouts, SpO2; menstrual is **write only** | webhook pointer, best effort; or poll | 300 req/min/user | not stated | yes, Testing mode; **refresh token dies in 7 days** |
| Oura API v2 | live; personal tokens deprecated 2025-12 | OAuth2 code + PKCE S256 | No: no CORS on API | sleep, readiness, HRV, resting HR, temp deviation, SpO2, steps, workouts; **no cycle** | webhook about 30 s after phone sync | 5000 per 5 min | free; **membership required** | yes, under 10 users no review |
| Whoop API v2 | live | OAuth2 code + secret, `offline` scope | No: no CORS | recovery, HRV, resting HR, SpO2, skin temp, sleep, strain, workouts | webhook (sleep, recovery, workout) | 100/min, 10,000/day | free | yes, sandbox 10 members; **terms forbid permanent copies** |
| Garmin Personal API | new, self-serve (reported 2026-10) | API key from Connect, exchanged for 24 h token, no refresh | No: key is a secret | activity, health, women's health | poll only | not published | free | **yes, built for it**; personal non-commercial |
| Garmin Health API (business) | live | OAuth 2.0 | No | full, with backfill | push or ping | not published | not published | needs Garmin approval |
| Withings Public API | live | OAuth2 code + secret | Data yes (`ACAO: *`), token no | weight, body comp, sleep, activity, temperature, SpO2, BP | notify webhook per data type | no more than 1 poll per 10 min per user | free; some biomarkers paid | yes, 10 users before review |
| Polar AccessLink v3 | live; transactions deprecated | OAuth2 code, Basic auth with secret | No: no CORS | exercises, sleep, Nightly Recharge (HRV), activity, cardio load, skin temp | webhook, signed | 500 + 20 x users per 15 min | not verified | not verified; likely yes |
| Samsung Health | Data SDK, Android only | partner access code | **No** | sleep, steps, HR, exercise, SpO2, skin temp | on device | n/a | free | dev mode only, partner intake reported closed |
| Apple HealthKit | no web API | n/a | **No** | everything, through an export or an app | see options | n/a | free | yes, by export |
| Health Auto Export (iPhone app) | live | your own bearer header | No: needs a receiving URL | 150+ metrics incl. sleep, HRV, workouts, cycle | iOS background refresh, no stated interval | n/a | $24.99 lifetime Premium for REST | **yes** |
| Strava API v3 | live; new policy 2026-06-01 | OAuth2 code + secret | Data yes (`ACAO: *`), token no | workouts | webhook, ID only | 200/15 min, 2000/day | subscription may be required | yes, Single Player Mode; **terms block a journal** |
| Aggregators (Terra, Junction, Rook, Thryve, Sahha) | live | vendor key on a server | No | normalised everything | webhooks | vendor | **$299 to $499 per month** | no free production tier |
| Open Wearables | open source, MIT | your own provider apps | No: self-hosted backend | normalised, many providers | webhooks | provider | hosting only | yes, but a VPS, not Vercel |

---

## 2. Per provider

### Google Fit REST API

- New developers cannot sign up since **2024-05-01**; "There is no alternative
  to the Fit REST API", migrate to the Google Health API or Health Connect.
  <https://developer.android.com/health-and-fitness/health-connect/migration/fit/faq>
- Shutdown date conflicts: the live migration guide gives no date and speaks
  of consolidation "over the course of 2027" with advance notice. Older cached
  copies said end of 2026.
  <https://developer.android.com/health-and-fitness/health-connect/migration/fit>
- **Verdict:** not buildable. Old data comes out by Google Takeout (file import).

### Android Health Connect

- Android only, Kotlin SDK, data stored encrypted on the device.
  <https://d.android.com/guide/health-and-fitness/health-connect/frequently-asked-questions>,
  <https://developer.android.com/health-and-fitness/health-connect/architecture>
- No OAuth and no REST access from Google. A third-party Android app
  (HCGateway) pushes to your own server. <https://github.com/CoolCoderSJ/HCGateway>
- **Verdict:** a web app cannot read it. A bridge app could post to the same
  hook as Health Auto Export.

### Fitbit Web API

- Support ended **2026-09-30**; the API and its OAuth endpoints were turned off
  **2026-11-02** and return HTTP 410. <https://developers.google.com/health/about>
- The date moved twice before that. <https://sahha.ai/blog/fitbit-api-sunset-migration/>
- Old Fitbit tokens do not carry over; users consent again and ids change to
  `healthUserId`. <https://developers.google.com/health/migration>
- **Verdict:** do not build. Fitbit devices are read through the Google Health API.

### Google Health API

- Stable `v4`, beta `v4beta` not for production. Skin temperature and BMR on
  the Q4 2026 roadmap. <https://developers.google.com/health/about>
- Auth: Google OAuth 2.0 through Google's client libraries; setup uses a
  **Web application** client and a client secret at the code exchange.
  <https://developers.google.com/health/migration/data-access>,
  <https://developers.google.com/health/setup>,
  <https://developers.google.com/health/codelabs/make-your-first-api-call>
- PKCE for a public browser client: **not verified** for this API.
- Access token 1 hour. Refresh token needs `access_type=offline`; it expires
  after 6 months unused, or **after 7 days while the app is in Testing mode**.
  Test users must be personal Google accounts, not Workspace.
  <https://developers.google.com/health/setup>
- Scopes `googlehealth.<x>` (`sleep`, `activity_and_fitness`,
  `health_metrics_and_measurements`, `nutrition`, `reproductive_health`
  write only, and more). **All are Restricted**: leaving Testing needs a
  security review. <https://developers.google.com/health/scopes>,
  <https://developers.google.com/health/about>
- Whether Google's "personal use" exemption covers restricted Health scopes:
  **not verified**. <https://support.google.com/cloud/answer/13464323>
- Data: sleep, weight, exercise, body fat (read and write); steps, heart rate,
  daily resting HR, daily HRV (RMSSD), SpO2, sleep temperature derivations,
  respiratory rate, VO2 max (read only); menstrual period **write only**;
  no readiness. <https://developers.google.com/health/data-types>
- Webhooks: a verified HTTPS subscriber; notifications are pointers
  (`healthUserId`, `dataType`, intervals); batched, best effort, retried up to
  24 hours, no latency promise. <https://developers.google.com/health/webhooks>,
  <https://developers.google.com/health/notifications>
- Rate limits: 300 requests per minute per user; unverified apps up to 100
  users. <https://developers.google.com/health/rate-limits>
- Terms: Limited Use, privacy policy required, store at the granularity
  collected (read from search snippets only, not the full text).
  <https://developers.google.com/health/policies/health-api-developer-user-data-policy?hl=en>
- Cost: no price on any page read; **not verified**.
- **Built** (`feat/health-google`, re-read 2026-12-23): authorize
  `https://accounts.google.com/o/oauth2/v2/auth` with `access_type=offline`
  and `prompt=consent`; token and revoke at `oauth2.googleapis.com`. Lists
  (`GET /v4/users/me/dataTypes/<type>/dataPoints`, AIP-160 `filter`,
  `pageToken`) for `sleep` (filtered on `civil_end_time`, page size 25),
  `daily-resting-heart-rate`, `exercise`, `weight`, `body-fat`; daily
  roll-ups (`POST …:dailyRollUp`, `range` of civil dates, `windowSizeDays: 1`)
  for `steps` and `active-energy-burned`. The exercise type enum spells
  pickleball `PICKELBALL`.
  <https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints>,
  <https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints/list>,
  <https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints/dailyRollUp>,
  <https://developers.google.com/health/aggregate-data>,
  <https://developers.google.com/health/data-types/sleep>
- **Unverified in the build**, marked `shortcut:` in code: the filter prefix
  for `daily-resting-heart-rate` and `body-fat` (`dailyRestingHeartRate.date`,
  `bodyFat.sample_time.civil_time`, copied from the camelCase
  `dailyHeartRateVariability.date` example); the roll-up field
  `activeEnergyBurned.kcalSum` (only `steps.countSum` has a sample); PKCE
  (sent; Google ignores or honours it, the secret is sent either way); a
  redirect URI with a query string (`/?health=google-health`) being accepted
  by the Web client form.

### Oura API v2

- Re-read 2026-12-23 for `feat/health-oura`: authorize
  `https://cloud.ouraring.com/oauth/authorize`, token
  `https://api.ouraring.com/oauth/token` (form-encoded, `client_id` and
  `client_secret` in the body, `code_verifier` when PKCE was used), revoke
  `https://api.ouraring.com/oauth/revoke?access_token=…` (method not stated;
  the build sends GET, unverified). Refresh tokens are single use.
  <https://cloud.ouraring.com/docs/authentication>

- Personal access tokens deprecated in December 2025; OAuth2 only.
  Authorization code with PKCE S256 recommended; a client-side flow gives a
  30-day token with no refresh; the server flow gives a single-use rotating
  refresh token. Every request needs a `User-Agent`.
  <https://cloud.ouraring.com/docs/authentication>
- About 10 users before Oura's approval. <https://cdn.jsdelivr.net/npm/oura-hr@1.1.0/OURA-API.md>
- Gen3 and later rings without an active membership cannot read data through
  the API. <https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API>
- Data: sleep, daily_sleep, daily_readiness (with `temperature_deviation`),
  daily_activity, daily_stress, daily_spo2, heartrate, workout, session; HRV
  in sleep. <https://cdn.jsdelivr.net/npm/oura-hr@1.1.0/OURA-API.md>,
  <https://nirmitee.io/blog/oura-api-integration-guide/>
- Cycle data: no endpoint found; a community request says it is app only.
  **Not verified** against the current spec.
  <https://oura-community.canny.io/feature-requests/p/mensuration-ovulation-data-added-to-oura-api>
- Webhooks: managed with client id and secret headers (server only),
  challenge handshake, subscriptions expire; notification about 30 seconds
  after the phone syncs, carries an id.
  <https://hookdeck.com/webhooks/platforms/guide-to-oura-webhooks-features-and-best-practices>
- Rate limit: 5000 requests per 5 minutes. <https://cloud.ouraring.com/docs/error-handling>
- CORS: no `Access-Control-Allow-Origin` on the API. Proxy the data calls.

### Whoop API v2

- Authorization code with client secret; `offline` scope for a refresh token;
  refresh tokens rotate; access token 3600 s; PKCE not mentioned.
  <https://developer.whoop.com/docs/developing/oauth>
- Data: recovery score, resting HR, HRV (rMSSD), SpO2, skin temperature
  (Celsius, skin not basal), sleep stages, strain, workouts.
  <https://developer.whoop.com/api/>
- Webhooks for workout, sleep and recovery (updated, deleted), HMAC-SHA256
  signed with the client secret, id only.
  <https://developer.whoop.com/docs/developing/webhooks>
- 100 requests per minute, 10,000 per day.
  <https://developer.whoop.com/docs/developing/rate-limiting>
- Sandbox app: up to 10 members, no request.
  <https://developer.whoop.com/docs/developing/app-approval>
- Terms: free; **no databases or permanent copies of Whoop data**, no AI
  training, delete when access ends. <https://developer.whoop.com/api-terms-of-use/>
- CORS: none. Proxy.

### Garmin

- Personal tier: pull only, Activity (JSON and FIT), Health and Women's
  Health. <https://developer.garmin.com/gc-developer-program/overview>
- Personal API key created in Garmin Connect, expiring after 30 to 365 days,
  exchanged for a 24-hour token; no refresh token; no webhooks mentioned;
  personal non-commercial use.
  <https://developer.garmin.com/gc-developer-program/personal/personal-faq/>
- Launch reported October 2026; whether some fields are withheld is unclear.
  <https://the5krunner.com/2026/10/22/garmin-personal-api/>
- Business tiers need an application; push, or ping and pull with backfill;
  1 to 4 weeks to integrate; fees not published.
  <https://developer.garmin.com/gc-developer-program/enterprise/program-faq/>,
  <https://developer.garmin.com/gc-developer-program/enterprise/health-api/>
- Connect IQ is a watch-app SDK, not a data API; not researched.
- CORS on the personal host: **not verified**.
- Re-read 2026-12-23: the Personal API page documents only the token call,
  `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token`
  with `Authorization: ApiKey <key>`; tokens last 24 hours or until the key
  expires; no refresh token ("call the token endpoint again"). The token reply
  shape and every data path are **not published outside the Swagger page**,
  which did not render. The build uses the Health API pull shapes as a
  stated shortcut (`owner-setup.md` §4).
  <https://developer.garmin.com/gc-developer-program/personal/personal-api/>

### Withings Public API

- For individuals and partners without a contract.
  <https://developer.withings.com/developer-guide/v3/withings-solutions/withings-api-plans/>
- Authorization code (expires in 30 s); exchange and refresh need the secret;
  access token 3 hours; refresh token 1 year, rotating. PKCE not mentioned.
  Webhooks per user and per data type (body, sleep, BP, activity, ECG), pull
  after notify; poll no more than once per 10 minutes per user.
  <https://developer.withings.com/llms.md>
- Skin temperature, sleep HRV and automatic SpO2 need the paid Advanced
  Biomarkers plan; about 10 users before review (third party, not confirmed
  officially). <https://openwearables.io/docs/providers/withings-api-integration>
- CORS: `Access-Control-Allow-Origin: *`. Data calls can go from the browser.

### Polar AccessLink v3

- Register a client, then register the user with `POST /v3/users`; token call
  uses HTTP Basic with the secret; token lifetime conflicting (about 1 year,
  or until revoked). Exercises from the last 30 days, sleep, Nightly Recharge,
  cardio load, continuous HR, activity, skin temperature. Transactions are
  deprecated; date-ranged endpoints exist. One signed webhook per client,
  deactivated after 7 days of failures. Limits 500 + 20 x users per 15 min.
  <https://www.polar.com/accesslink-api/>
- Cost, single-user approval and full terms: **not verified**.
- CORS: none. Proxy.

### Samsung Health

- Data SDK is an Android library; Samsung Health 6.30.2+, Android 10+.
  <https://developer.samsung.com/health/data/overview.html>
- Distribution needs a partner request; without it, developer mode only.
  <https://developer.samsung.com/health/data/process.html>
- Old Android SDK deprecated since 2025-07-31.
  <https://developer.samsung.com/health/android/overview.html>
- No public web API. <https://forum.developer.samsung.com/t/restful-api/4780>
- **Verdict:** not reachable from a web app.

### Apple HealthKit

| Option | How | Live? | Server? | Status in bujo |
|---|---|---|---|---|
| `export.zip` | Health app, Export All Health Data | no | no | **ships**: Settings › Data › Apple Health (`docs/import/apple-health.md`) |
| Health Auto Export, JSON file | export a JSON file, pick it in Settings › Data | no | no | **ships**: Settings › Data › Health Auto Export |
| Health Auto Export, REST push | app POSTs JSON to a URL with your header | background, no stated interval | yes, a hook function | not built |
| Shortcuts | a personal automation reads samples and calls Get Contents of URL | on a schedule the phone allows | yes | not built; not verified from a source |
| Companion iOS app | native HealthKit reader | yes | yes | out of scope |

- HealthKit is native only. <https://Wiki.Openhumans.org/wiki/Apple_Health>
- Health Auto Export: Premium needed for automatic REST pushes ($1.99 a
  month, $6.99 a year or $24.99 lifetime); custom headers; one automation per
  data type. <https://apps.apple.com/us/app/health-auto-export-json-csv/id1115567069>,
  <https://github.com/Lybron/health-auto-export/wiki>
- Health Auto Export JSON file import (read 2026-12-23, pages updated 2026-10-31 and 2026-12-21):
  <https://help.healthyapps.dev/en/health-auto-export/export-format>,
  `/export-format/health-metrics`, `/export-format/workouts`,
  `/automations/rest-api`. The file is `{ "data": { "metrics": [], "workouts": [], ... } }`.
  A metric is `{ name (snake_case), units, data: [{ qty, date, source }] }`; dates are
  `yyyy-MM-dd HH:mm:ss Z`. Workouts have a v2 shape (`id`, `name`, `start`, `end`,
  `duration` in seconds, `distance`/`activeEnergyBurned`/`totalEnergy` as `{ qty, units }`)
  and a v1 shape with no `id`. Parser: `src/lib/import/healthAutoExport.ts`.
  Mapping, one row each: `step_count` to steps; `active_energy` to activeKcal;
  `resting_heart_rate` to restingHR; `dietary_energy`, `protein`, `carbohydrates`,
  `total_fat` to the food totals; `sleep_analysis` (Summarize Data on, `totalSleep`) to
  sleep on the wake day; `weight_body_mass`, `body_fat_percentage` to the body row;
  `basal_body_temperature` (earliest reading of the day) to the cycle temperature;
  workouts to workouts, keyed `hae:<id>`, or `hae:<start string>` for v1.
  Counted and not kept: `heart_rate` Min/Avg/Max (not a resting rate), HRV, blood
  pressure, every other metric, symptoms, cycle tracking, state of mind, medications,
  ECG, heart rate notifications, routes. Sleep rows that are single segments
  (Summarize Data off) are counted and not read. A phone and a watch that both count
  steps are never added: the watch wins, else the source with most samples.
  Not verified against a real file: only the public pages above. The metric names
  `resting_heart_rate`, `active_energy`, `weight_body_mass`, `body_fat_percentage`,
  `basal_body_temperature`, `dietary_energy`, `total_fat` come from the snake_case
  rule on the metrics page and the supported-data list, not from a sample file.
- **Push mode, not built.** The REST automation POSTs the same JSON to a URL with your
  own headers (`Authorization: Bearer ...`), and `Batch Requests` splits a large JSON
  body over many requests. It needs a public endpoint (`api/health-hook.ts`) that
  checks a secret in constant time, caps the body size, and puts the payload in a
  per-user inbox the browser drains on open through this same parser and planner (the
  function never writes a journal). That needs a Supabase sign-in, a server-side token
  table and a `data-engineer` review (see `architecture.md` transport (c)). It must not
  take cycle or temperature data, because `cyclePrivacy.ts` promises that data is never
  sent to a server. Until the owner decides on a server, use the file.
- An open-source receiver exists. <https://github.com/irvinlim/apple-health-ingester>

### Strava API v3

- Token exchange needs the secret; access 6 hours; refresh rotates.
  `/oauth/deauthorize` is removed on 2027-06-01.
  <https://developers.strava.com/docs/authentication/>
- Webhooks: one subscription per app, id only, answer in 2 s.
  <https://developers.strava.com/docs/webhooks/>
- 200 per 15 minutes and 2,000 per day overall.
  <https://developers.strava.com/docs/rate-limits/>
- New apps start at athlete capacity 1 (Single Player Mode).
  <https://communityhub.strava.com/developers-knowledge-base-14/strava-api-faq-12906>
- API Policy, effective 2026-06-01: show data only to its owner; a
  subscription may be required; **no AI use, including a context window**;
  **no cache longer than 7 days**; delete within 30 days of revoke.
  <https://www.strava.com/legal/api_policy>
- New base URL `api-v3.strava.com` from 2027-01-04 (third party).
  <https://tryterra.co/blog/strava-api-changes-2026>
- **Verdict:** do not build. The journal keeps history and has AI features.

### Aggregators

| Vendor | Price read 2026-12-23 | Apple Health | Own provider keys? | Source |
|---|---|---|---|---|
| Terra | $499 a month, no free plan | needs their mobile SDK | own keys for Whoop, Strava | <https://docs.tryterra.co/health-and-fitness-api/pricing> |
| Junction (was Vital) | $300 a month Launch, sandbox free | Junction Connect iOS app (listed under Enterprise on the price page) | no, by default | <https://www.junction.com/pricing>, <https://docs.junction.com/wearables/vital-app/introduction> |
| ROOK | $399 a month, 12-month term | SDK or their iOS app | not verified | <https://www.tryrook.io/pricing> |
| Thryve | from 499 euro a month, 14-day trial | SDK, mobile only | not verified | <https://www.thryve.health/pricing> |
| Sahha | $299 a month (annual) | SDK | **yes**, and Garmin approval | <https://sahha.ai/pricing/>, <https://docs.sahha.ai/docs/connect/integrations> |
| Open Wearables | free, MIT, self-hosted (FastAPI, Postgres, Redis, Celery) | SDK, or upload `export.xml` | **yes** | <https://github.com/the-momentum/open-wearables> |

**Verdict:** none fits one user. Every vendor costs $3,600 a year or more, and
they still need an iOS app for Apple Health. Open Wearables is free but needs
a server Vercel cannot run.
