---
name: health-import
description: Use when adding ONE health data source to bujo end to end, as a file import or a live OAuth connection - "import my Oura / Whoop / Fitbit / Garmin / Withings / Polar / Strava / Google data", "connect my smart ring", "get live data from <app> into the dashboards", "add a health importer", or any change under src/lib/import/ or api/health-*. Reads docs/health-integrations first, writes a pure parser with a fixture test, merges through lib/ingest, adds a Settings › Data row, and for OAuth a Vercel function, env vars and the CSP entry.
---

# Health import: one provider, end to end

**Every provider is an adapter in front of `lib/ingest`. It turns a provider
payload into `ImportRecord[]` and nothing else.** Validation, dedupe, the
conflict rule and the single `replaceAll` already exist. If your change writes
to the store any other way, stop: that is the bug this skill exists to
prevent.

Background, read in this order before any code:

| Read | For |
|---|---|
| `docs/health-integrations/README.md` | the recommendation and the provider order |
| `docs/health-integrations/providers.md` | the chosen provider's auth, data, limits, terms, with dates read |
| `docs/health-integrations/architecture.md` | transports (a) to (d), the mapping table, tokens, auto-apply |
| `docs/import/ingest-architecture.md` | the envelope, ranges, conflict rule (the base contract) |
| `src/lib/health/README.md` | the one adapter that already ships (Apple), the model to copy |
| `docs/health-integrations/owner-setup.md` | what the owner must have done before an OAuth branch can be tested |

**Re-check the provider's status page first.** `providers.md` cites dates;
health APIs move (Google Fit shut down, Fitbit moved to the Google Health API).
If the page says something different from the doc, update the doc in the same
branch.

## Steps

### 1. Pick and scope

1. One provider, one transport. File import (a) first if the provider has an
   export; OAuth (b) only after the owner has finished `owner-setup.md` for it.
   Ask the owner which device they wear if it is not written down.
2. Cut the branch: `feat/import-<provider>` (file) or
   `feat/health-oauth-<provider>`. Check Plane for an existing item first
   (one distinctive token, `workitem search`), label `repo:bujo` and `type:feat`.
3. List which provider fields you map, using `architecture.md` §6.1. Anything
   from §6.2 (HRV, readiness, temperature deviation) is a storage change: stop
   and get the `data-engineer` agent's review, and ship a card that reads it in
   the same branch, or leave it out.

### 2. Parser: a pure function

File: `src/lib/import/<provider>.ts` (create `src/lib/import/README.md` with a
change to file table when the folder passes four files).

```ts
// shape, not a template to paste blindly: see parser-template.md beside this file
export function <provider>ToRecords(payload: unknown, opts: { tz?: string }): {
  records: ImportRecord[]
  dropped: { reason: string; count: number }[]
}
```

| Rule | Why |
|---|---|
| No store, no fetch, no `Date.now()` inside | pure means testable with a literal; the fetch belongs to the caller |
| Days come from the provider's own local day field (`day`, `calendarDate`, `dateOfSleep`) when it has one | constructing a day from a UTC instant moves records west of Greenwich; `lib/date.ts` only, never `new Date("YYYY-MM-DD")` |
| Sleep belongs to the **wake day** | D1 in `ingest-architecture.md` |
| Activity names through an explicit map to `ActivityKey`; unknown is **rejected** | `normalizeActivity` returns `other` silently |
| Units converted here: km, minutes, kg (`weightKg`), Celsius (`tempC`) | the envelope is canonical; the planner converts to the user's display unit |
| A temperature **deviation** never goes into `tempC` | `CyclePoint.temp` is absolute BBT; see the trap in `architecture.md` §6.1 |
| Count every dropped sample by reason | the preview says what was not imported; silence reads as "there was nothing" |
| Add the source to `ImportSource` and `SOURCE_CODE` in `envelope.ts`; extend `srcKey` if the provider id is stable | two providers must never share a `src` prefix |

### 3. Test: fixture-based, named for the failure

File: `src/lib/import/<provider>.test.ts`, fixture in
`src/lib/import/fixtures/<provider>-<what>.json`, cut from the provider's
documented sample response (cite the URL in the fixture's sibling comment).
No real personal data in a fixture.

Name each test for the failure it catches:

- `a sleep that crosses midnight lands on the wake day`
- `importing the same payload twice plans zero changes`
- `a typed mood is a conflict, not an overwrite`
- `an unknown activity is rejected, not stored as other`
- `a temperature deviation is not written as a basal temperature`
- `a lb weight in the payload is stored in kg in the envelope`

The second and third run the records through `validate` and `plan` with a
literal journal. Arm one test on a canary: break the parser on purpose, see it
go red, revert.

### 4. Merge: through the existing path only

`records -> validate -> plan(records, data) -> preview -> replaceAll(migrate(plan.next), { stamp: true })`.
Reuse `useHealthImport` (`src/components/settings/useHealthImport.ts`): split
its file-reading half from its plan-and-apply half if it needs a second caller,
do not copy it. For a networked source, auto-apply only a plan with zero
conflicts (`architecture.md` §5).

### 5. UI: one row in Settings › Data

`src/components/settings/DataTab.tsx`, next to `AppleHealthCard`. Use `Cells`,
`Cell`, `InfoCell` (`ui/cells.tsx`, `ui/infoCell.tsx`) and a `Sheet` for long
content. A row that opens a sheet passes `opensSheet`, or `npm run a11y` never
scans it. Settings draws as a phone on every device (`AsPhone`): no desktop
branch. Text a person reads is points, not paragraphs (`string[]`).

Row states: Connect / Connected as <name> · last synced <day> · Refresh /
Reconnect / Disconnect (asks first, names what it removes; imported values
stay). See `docs/design/USER-CONTROL.md`.

### 6. OAuth only: the function, env, CSP

| Piece | Rule |
|---|---|
| `api/health-token.ts` (one function, `provider` in the body) | first line `/// <reference types="node" />`; `export const config = { runtime: 'nodejs' }`; secrets from `process.env` only; allow-list `provider`; never log a token or code |
| Tests for a function | `api/_health-token.test.ts`: the underscore keeps it from being deployed as a function |
| Env vars | `<PROVIDER>_CLIENT_ID`, `<PROVIDER>_CLIENT_SECRET`, set by the owner in Vercel. Claude never creates or enters one |
| Redirect | the app origin plus `?health=<provider>`; `state` and the PKCE verifier in `sessionStorage`; clear the code from the URL after use. Do not reload over it (the `#access_token` trap in `CLAUDE.md`) |
| Tokens | `localStorage` key `bujo:health:<provider>`, never inside `bujo:data`, never in a backup |
| CSP | add the provider API host to `connect-src` in `vercel.json`; the host must be a literal in the fetching file so `csp.contract.test.ts` sees it |
| Egress | inbound data needs no `forEgress`, but nothing in this path may send the journal; `egress.contract.test.ts` must stay green |
| Cycle data | never through a server path that stores it (`cyclePrivacy.ts` promise) |

### 7. Demo seed, if a page renders new data

If a card renders a new field, seed it in `src/lib/demo.ts` derived from
values already drawn (no new `rand()` call, it shifts every later fixture),
bump `DEMO_VERSION`, and cover the window the card reads.

### 8. Gates

Build, then every gate in one background log (owner rule 2026-12-12), read
every `exit=` line before merge:

```
npm run verify                      # tsc -b, vitest, eslint, vite build
npm run design && npm run contrast  # not in verify, in CI
BUJO_URL=http://localhost:4310 npm run clipped
BUJO_URL=http://localhost:4310 npm run a11y
```

Preview on 4310+ with `--strictPort`. Then open Settings › Data at 390 and
1440 and import the fixture by hand; quote the preview counts in the PR.

## Checklist

- [ ] Read the docs folder; provider status re-checked, date written in `providers.md`
- [ ] Plane item found or filed, `repo:bujo`, moved to In Progress
- [ ] Parser is pure; no store, no fetch, no `new Date("YYYY-MM-DD")`
- [ ] `ImportSource` and `SOURCE_CODE` extended; `srcKey` decided
- [ ] Fixture test, named for failures, armed on a canary
- [ ] Re-import plans zero changes; typed value is a conflict
- [ ] No field from `architecture.md` §6.2 without `data-engineer` review
- [ ] Settings › Data row with `Cell` / `Sheet`, `opensSheet` where it opens one
- [ ] OAuth: function with the node reference, env names documented, CSP host added, contract tests green
- [ ] Tokens outside `bujo:data`; Disconnect revokes and deletes them
- [ ] Demo seed if a page renders new data
- [ ] All gates exit 0, quoted; checked by hand at 390 and 1440
- [ ] Docs updated in the same commit: `providers.md` status, `src/lib/import/README.md`

## Traps

| Trap | Instead |
|---|---|
| A fetch to a new host works in `vite preview` and is blocked in production | preview sends no headers; add the host to `vercel.json` and keep it a literal |
| `api/<name>.test.ts` deployed as a public function | name it `_<name>.test.ts` |
| A token saved inside the journal rides every sync and backup | `bujo:health:<provider>` key |
| Rings rescore last night after the morning sync | re-fetch the last 2 days; the plan turns a same value into a no-op |
| Two providers both send steps and the day doubles | one owner per field (`architecture.md` §3.1) |
| "Lowest heart rate" mapped to resting HR | map only the provider's resting or average field, say which in the map's comment |
| Temperature deviation stored as a temperature | separate field, or drop it |
| A lookup map that silently misses (`FOODS`-style) | assert the mapped count in the test |
| A gate pointed at another worktree's preview | compare the served `assets/index-*.js` with your `dist/index.html` |
| Writing secrets or creating provider accounts | never; list the step in `owner-setup.md` and stop |
