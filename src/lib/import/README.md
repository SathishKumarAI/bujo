# `lib/import`: connected health devices

Every provider is an adapter in front of `lib/ingest`. A provider's documents
become `ImportRecord[]`, `lib/ingest` validates and plans them, and the plan
lands as one `replaceAll`. Nothing here writes to the store.

| Change | File |
|---|---|
| A provider's name, scopes, authorize URL, API paths, env var names, the fields it fills | `providers.ts` (and the server copy in `api/health-token.ts` PROVIDERS) |
| Which Oura field fills which journal field; units; the activity map | `oura.ts` |
| Which Garmin field fills which journal field; the activity map | `garmin.ts` |
| Connecting a key provider (Garmin): the passphrase, re-minting as refresh | `connect.ts` `connectWithPassphrase`; the server check is `mint` in `api/health-token.ts` |
| Which Google Health field fills which journal field; the exercise type map | `google-health.ts` |
| Health Auto Export (iPhone app) JSON FILE: the mapping, the workout name map, the size cap, the refusal messages | `healthAutoExport.ts` (no network; the row is `components/settings/HealthAutoExportCard.tsx`, the write is `useHaeImport.ts`) |
| PKCE, finishing the OAuth return, token storage and refresh, the GETs through the proxy | `connect.ts` |
| Catching `?health=<id>&code=…` at boot, before anything else reads the URL | `healthReturn.ts` (called from `main.tsx`) |
| Parse, validate, plan; fetch on open; the row's status line | `sync.ts` |
| Token exchange, refresh, revoke, and the allow-listed GET proxy | `../../../api/health-token.ts` |
| The Settings rows; the one write | `components/settings/HealthConnectCard.tsx`; `useHealthConnect.ts` |
| Tests | `oura.test.ts`, `garmin.test.ts`, `google-health.test.ts`, `healthAutoExport.test.ts` (mapping, dedupe, never overwrite; the HAE test also covers the size cap and prototype keys), `connect.test.ts` (OAuth, fetch on open), `api/_health-token.test.ts` (proxy, secrets) |

```
Connect row -> authorize page (PKCE S256, state in sessionStorage)
  -> /?health=oura&code=…  -> healthReturn.ts moves it to sessionStorage
  -> sync.ts autoFetch -> connect.ts finishReturn -> POST /api/health-token (adds the secret)
App open (after first paint, every 30 min at most):
  connect.ts fetchDocs -> GET /api/health-token?path=… (Bearer) -> provider API
  -> oura.ts -> validate -> plan -> replaceAll(plan.next, { stamp: true }), one undo step
```

## Rules

| Rule | Why |
|---|---|
| `connect.ts` never sees a journal; `sync.ts` never calls the network | `egress.contract.test.ts` flags any module holding `JournalData` that also sends. The split keeps that tripwire meaningful |
| The token is `localStorage['bujo:health:<id>']`, never inside `bujo:data` | a backup or a sync would carry it otherwise; "Erase everything" still removes it (`bujo:` prefix) |
| No provider host in `vercel.json` | the browser navigates to the authorize page (not `connect-src`) and fetches only `/api/health-token` (`'self'`) |
| A value you typed is never replaced | `plan()` makes it a conflict; `plan.next` keeps yours; the row says "N kept yours" |
| Re-read the last 2 days every fetch | rings rescore last night; a same value is a no-op, a machine-only value updates |
| Workouts keyed `ou:<oura id>`, no `at` | `validate` checks `at` against this browser's local day, which may not be the ring's |

## Adding a provider

1. `<id>.ts`: a pure parser, with a fixture test named for the failures.
2. An entry in `providers.ts` and the same hosts, paths and env names in `api/health-token.ts` PROVIDERS (the test fails if they differ).
3. The id in `ImportSource`, `SOURCE_CODE` and `SOURCES` (`lib/ingest/envelope.ts`, `validate.ts`).
4. The env vars and steps in `docs/health-integrations/owner-setup.md`.

## File-only providers

Health Auto Export is a file import, not a connection: it has no entry in
`providers.ts`, no env vars and no `api/` code, so it needs no keys and shows on
every deployment. Its fixture is `fixtures/health-auto-export-week.json`, shaped from
the public format pages (see `docs/health-integrations/providers.md`).
