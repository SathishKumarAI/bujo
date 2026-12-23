# Web

Scope: `vercel.json`, `docker/security-headers.conf`, `docker/nginx.conf`,
`src/lib/csp.contract.test.ts`, `src/lib/deepLink.ts`, `vite.config.ts`
(service worker), `index.html`, the built `dist/`.

What is already good:

- `vercel.json:17-26` sends `nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, HSTS 2 years with
  `includeSubDomains; preload`, a closed `Permissions-Policy`, COOP and CORP
  `same-origin`.
- CSP: `script-src 'self' https://accounts.google.com` (no `unsafe-inline`,
  no `unsafe-eval`), `object-src 'none'`, `frame-ancestors 'none'`,
  `base-uri 'self'`, `form-action 'self'`, a named `connect-src` list.
- `index.html` has no inline script.
- `csp.contract.test.ts` fails when a fetched host is missing from
  `connect-src`, when `script-src` loses Google, or opens to every host, and
  when its own source glob matches nothing.

## WEB-1 · Low · Self-host CSP has drifted from `vercel.json`

**Evidence**

- `docker/security-headers.conf:4` `frame-src` has no
  `https://accounts.google.com`; `vercel.json` has it.
- The self-host `connect-src 'self' https:` allows every HTTPS host (noted as
  residual in `docs/security/hardening-2026-06-17.md`).
- `csp.contract.test.ts:37` imports `vercel.json` only. Nothing reads the
  nginx file.

**Impact**

- Google sign-in in an iframe fails on the self-host build. An injected
  script (if one ever lands) can send data to any HTTPS host there.

**Fix**

- Make the contract test also parse the CSP out of
  `docker/security-headers.conf` and assert the same `script-src`,
  `frame-src` and `frame-ancestors`. Name the self-host API origin in
  `connect-src` through an nginx `envsubst` template.

**How to verify the fix**

- The contract test fails when a directive differs between the two files.

## WEB-7 · Low · Tauri config sets `"csp": null`

**Evidence**

- `src-tauri/tauri.conf.json:26`: `"csp": null`.

**Impact**

- The desktop build runs with no CSP at all, so the CSP defence in this file
  does not apply there.

**Fix**

- Copy the `vercel.json` policy into `app.security.csp`, with Tauri's own
  `ipc:` and `asset:` sources added.

**How to verify the fix**

- `npm run tauri:dev`, then in DevTools: `document.querySelector('meta[http-equiv="Content-Security-Policy"]')`
  or the response header is present.

## WEB-2 · Info · `microphone=()` can block the voice assistant (unverified)

- `vercel.json:19` and `docker/security-headers.conf:9` set
  `Permissions-Policy: … microphone=() …`.
- `src/lib/speech.ts` uses the Web Speech API (`SpeechRecognition`), and
  `index.html` advertises "a voice assistant that files what you say".
  Chromium gates speech recognition on the `microphone` feature, so the
  header can switch the feature off in production.
- Not measured in a browser in this audit. Check: open the deployed app,
  start voice input, read the console for a permissions-policy violation. If
  it fails, set `microphone=(self)`.

## WEB-3 · Info · Known residuals

- `style-src 'unsafe-inline'`: the app uses inline `style={{}}`. Already
  recorded in `docs/security/hardening-2026-06-17.md`.
- `img-src https:` lets an image load from any host. With no script
  injection, this is only a tracking-pixel channel for text a user pastes.
- `connect-src` includes `api.github.com` and `gist.github.com`, which are
  write-capable channels if a script ever runs. Accept while gist sync exists.

## WEB-5 · Info · Service worker caches no private response

- `vite.config.ts:31-58`: precache is `**/*.{js,css,html,svg}` from `dist`.
  Runtime caches are Google Fonts and the `three` chunk only. No rule matches
  `/api/`, Supabase or a health provider.
- `dist/sw.js` registers a `NavigationRoute` with no denylist, so a browser
  tab opened at `/api/sync` shows the app shell, not the function. A
  `navigateFallbackDenylist: [/^\/api\//]` makes that honest. No data risk.
- The Google Fonts rule is dead: fonts are self-hosted with `@fontsource`,
  and the Vercel `style-src` does not allow `fonts.googleapis.com`.

## WEB-6 · Info · No XSS sink in app code; deep links stay strings

- `grep -rnE "dangerouslySetInnerHTML|\.innerHTML|outerHTML|insertAdjacentHTML|\beval\(|new Function|javascript:|document\.write|postMessage|addEventListener\(['\"]message" src`
  (tests excluded): no match.
- In `dist/`, the only `innerHTML` and `dangerouslySetInnerHTML` strings are
  inside the React and Recharts chunks (framework internals).
- No `message` event handler, so there is no `postMessage` trust boundary.
- Proof test 3: `readDeepLink('?view=javascript:alert(1)&day=<img>&on=x&surface=evil')`
  gives `day`, `on`, `surface` as `null` and `view` as the plain string
  `"javascript:alert(1)"`. The view id is used for state and for
  `URLSearchParams`, never as an `href`, so it is inert.
- `window.location.assign` has one call site
  (`HealthConnectCard.tsx:90`), and its URL is built from the provider table,
  not from the address bar.
