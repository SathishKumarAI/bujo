# Data protection on the device

Scope: `src/lib/crypto.ts`, `src/lib/storage.ts`, `src/lib/syncSecret.ts`,
`src/lib/imageStore.ts`, `src/lib/wipe.ts`, `src/lib/csv.ts`,
`src/components/settings/download.ts`, `src/lib/import/connect.ts`,
`src/lib/health/zip.ts`, `src/lib/conflict.ts`.

What is already good:

- `src/lib/crypto.ts`: PBKDF2-HMAC-SHA256 at 600 000 rounds (v2), AES-GCM
  256, a new random 16-byte salt and 12-byte IV for every encryption, the
  round count stored per blob. The key is non-extractable and never stored.
- With a passcode set, the journal lives only in `bujo:enc` and the plaintext
  key is removed (`src/lib/storage.ts` `writeEncrypted`). The sync passphrase
  is sealed too (`bujo:sync.enc`, `src/lib/syncSecret.ts`).
- "Erase everything" signs out of Supabase first
  (`DemoResetCard.tsx:69`), then sweeps `bujo:`, `bujo.ui.`, `sb-` by prefix
  and deletes both IndexedDB databases with a timeout.
- `stripSyncSecrets` removes all 7 `SYNC_SECRET_KEYS` (proof test 4).
  Health tokens are outside `bujo:data`, so no backup carries them.

## DATA-1 · Medium · Photos stay in plaintext in IndexedDB under a passcode

**Status: Fixed in `1848abf7`.** Photos are sealed under the data key (`lib/dataKey.ts`; `imageStore.ts` `sealPhotos`). A photo cannot be shown until unlock. Photos stored before the passcode are sealed on set and on each unlock. Removing the passcode decrypts them first. Change passcode re-wraps the data key only: photos are not rewritten, so a crash mid-change never strands one.

**Evidence**

- `src/lib/imageStore.ts:48`: `store.put(dataUrl, id)` writes the photo as a
  plain data URL into database `bujo-images`. The file has no call to
  `encryptString` and no reference to the passcode.

**Impact**

- A person with the unlocked device profile, or a copy of the browser
  profile folder, sees every photo while the journal text is encrypted. The
  passcode card implies the whole journal is protected.

**Fix**

- Smallest honest fix: say on the passcode card that photos are not
  encrypted.
- Real fix: when a passcode is set, store
  `encryptString(dataUrl, passcode)` and decrypt on read with the session
  passcode, as `syncSecret.ts` does.

**How to verify the fix**

- With a passcode set, add a photo, then in DevTools read `bujo-images`.
  The value starts with `{"v":2,"salt"`, not `data:image/`.

## DATA-2 · Medium · Health tokens and the Garmin passphrase stay in plaintext

**Status: Fixed in `1848abf7`.** Health tokens, and the Garmin owner passphrase kept as `refreshToken`, are sealed under the same data key (`import/connect.ts` `sealConnections`). The plain token exists only in memory while unlocked. Live import runs only after unlock. Removing the passcode decrypts them first. The audit asked Garmin to stop keeping the passphrase; the owner chose to seal it instead (2026-12-23).

**Evidence**

- `src/lib/import/connect.ts:27`: tokens are at `localStorage['bujo:health:<id>']`
  as JSON with `accessToken` and `refreshToken`.
- `src/lib/import/connect.ts:207`: for Garmin, `refreshToken: passphrase`,
  so the OWNER's server passphrase is stored as is.
- Neither path checks for a passcode.

**Impact**

- Anyone with the device profile can read the Oura or Google Health refresh
  token (long-lived access to health data) and the Garmin owner passphrase
  (which mints tokens for the owner's Garmin account through `/api/health-token`).
- An XSS bug, if one ever lands, reads them too. CSP makes that unlikely
  (see `web.md`).

**Fix**

- Seal `bujo:health:*` under the passcode the same way `syncSecret.ts` seals
  the sync passphrase.
- For Garmin, do not keep the passphrase: keep the minted token and ask for
  the passphrase again when it expires.

**How to verify the fix**

- Connect a provider with a passcode set; `localStorage['bujo:health:oura']`
  holds a `{v,salt,iv,data}` blob.

## DATA-3 · Medium · A 4-character passcode is accepted

**Status: Fixed in `9971d963`** (2026-12-23). A new or changed passcode needs
8 characters, and the form says "At least 8 characters." before anything is
typed. `unlock` has no length rule, so an older short passcode still opens.
Not done: the 12-character rule for the sync passphrase.

**Evidence**

- `src/components/settings/PasscodeCard.tsx:14`: `if (pc.length < 4)` is the
  only rule. The sync passphrase rule is 6 characters
  (`src/components/account/CloudSyncCard.tsx:28`).
- `src/lib/crypto.ts` comment: one derivation is about 59 ms here.

**Impact**

- An attacker with a copy of `bujo:enc` tries all 10 000 four-digit codes in
  about 10 minutes on one CPU core, faster on a GPU. Six lowercase letters
  is about 3.6 days on one core. The encryption is only as strong as the
  passcode.

**Fix**

- Require 8 or more characters for the passcode and 12 or more for the sync
  passphrase, or show a strength line that names the offline cost.

**How to verify the fix**

- `PasscodeCard` test: `1234` shows the error and writes no `bujo:enc`.

## DATA-4 · Low · CSV export allows formula injection

**Evidence**

- `src/lib/csv.ts:8-10`: `esc()` quotes only on `"`, `,` or newline. It does
  not neutralise a leading `=`, `+`, `-`, `@`, tab or CR.
- Proof test 1 output: `,=HYPERLINK("http://example.invalid","x"),` and
  `,@SUM(1+1),` appear unquoted in `entriesCsv`.

**Impact**

- Text that came from outside (an import, a synced device, a shared backup)
  runs as a formula when the CSV is opened in Excel or Sheets. `HYPERLINK`
  can send cell data to a remote host when clicked.

**Fix**

- In `esc()`: if `/^[=+\-@\t\r]/.test(s)`, prefix `'`. Keep the quoting rule.
  Note `parseMetricsCsv` reads numbers only, so the prefix does not break
  the round trip for metrics.

**How to verify the fix**

- `csv.test.ts`: an entry with text `=1+1` exports as `'=1+1`.

## DATA-5 · Low · "Erase everything" does not revoke health tokens

**Status: Fixed in `15dc4753`** (2026-12-23). `eraseDevice()` (`src/lib/wipe.ts`)
calls `disconnectAll()` (`src/lib/import/connect.ts`) before it deletes a key.
Each connected provider gets one revoke, all at once, each with a 4 second
limit (`REVOKE_TIMEOUT_MS`). A revoke error or timeout never stops the erase.
The summary says "Disconnected Oura." or names the place to do it by hand.

| Provider | Revoke | Source |
|---|---|---|
| Oura | our function, `GET https://api.ouraring.com/oauth/revoke?access_token=` (it needs no secret, but Oura sends no CORS headers) | `providers.md`, Oura API v2 |
| Google Health | our function, form `POST https://oauth2.googleapis.com/revoke` with `token=` | `providers.md`, Google Health |
| Garmin | none: a Personal API key, held by the owner in Vercel. The summary says to delete the key in Garmin Connect on the web, Settings | `owner-setup.md` 4.1 |

- The access token is refreshed first when it is expired, so a revoke does
  not fail on a stale token.
- The Settings "Disconnect" row already revoked; it now shows the result.
- The `bujo:` keys in `sessionStorage` (the PKCE verifier) are removed too.
- No new host: the browser calls `/api/health-token` (`'self'`).
- Manual places: Oura app, Settings, App integrations
  (ouraring.com/blog/data-sharing-partner-integrations, read 2026-12-23);
  Google, myaccount.google.com/connections.
- Not verified against a real provider: the Oura revoke method and the Oura
  manual place.
- Tests: `src/lib/wipe.test.ts`, "erasing revokes health grants first". The
  four revoke tests fail with the `disconnectAll()` call removed (armed).

**Evidence**

- `src/lib/wipe.ts` removes `bujo:health:*` keys locally. It does not call
  `disconnect()` (`src/lib/import/connect.ts`), which is what revokes at the
  provider.
- `sessionStorage` (`bujo:health:pkce`) and CacheStorage are not cleared.
  CacheStorage holds static assets only (`web.md` WEB-5), so that part is
  harmless.

**Impact**

- A refresh token copied before the wipe stays valid at Oura or Google.

**Fix**

- In `DemoResetCard`, call `disconnect(id)` for each connected provider
  before `eraseDevice()`, the same way `signOut()` runs first.

**How to verify the fix**

- Mock `fetch` in the `DemoResetCard` test; the erase posts
  `action: 'revoke'` once per connected provider.

## DATA-6 · Low · A backup file is plaintext under a passcode

**Status: Fixed in `1848abf7`.** "Save an encrypted copy" (`downloadBackup(data, seal)`) writes `cadence-backup-DATE.encrypted.json`, sealed with the journal passcode. Restore detects the kind (`lib/backupFile.ts`), asks for the passcode only for the encrypted kind, and a wrong passcode changes nothing. The plain copy stays.

**Evidence**

- `src/components/settings/download.ts:31`: `exportJSON(stripSyncSecrets(await inlineImages(data)))`.
  No encryption step. It carries every domain, including cycle and recovery,
  and every photo inlined.

**Impact**

- A backup in Downloads or a cloud folder is the whole journal in clear
  text, while the user may believe the passcode covers it.

**Fix**

- Offer "Encrypted backup" that wraps the same text with
  `encryptString(text, passcode)`, and say on the plain button that it is
  not encrypted.

**How to verify the fix**

- The downloaded file parses as `{v,salt,iv,data}` and `importJSON` after
  `decryptString` gives the same journal.

## DATA-8 · Low · UI keys and the food cache stay in plaintext

**Evidence**

- `bujo.ui.*` keys (for example `bujo.ui.cycle.group`,
  `bujo.ui.recovery.group`) and `bujo:food-cache`
  (`src/lib/food/lookup.ts:36`, "30 days of the user's own food search
  queries" per `src/lib/wipe.ts:20`) are written in clear text in every mode.

**Impact**

- With the journal locked, these keys still show that the person uses the
  cycle and recovery pages and what food they searched.

**Fix**

- Either move these keys into the encrypted journal, or list them on the
  passcode card as not covered. Clearing `bujo:food-cache` on lock is the
  cheapest part.

**How to verify the fix**

- Lock the journal and list `localStorage` keys; none outside the stated
  list.

## DATA-7 · Info · No prototype pollution; zip import has no decompressed cap

- Proof test 2: `importJSON` of
  `{"__proto__":{"polluted":"yes"},"settings":{"__proto__":…},"habitLog":{"__proto__":["x"]}}`
  then `mergeJournals` both ways leaves `({}).polluted` and
  `({}).polluted2` as `undefined`. Spread and `JSON.parse` create own keys
  only.
- `src/lib/health/zip.ts` streams `DecompressionStream('deflate-raw')` and
  does not enforce `uncompressedSize`. A zip bomb only costs the user's own
  tab CPU, because the file is one the user picks. No action needed now.
