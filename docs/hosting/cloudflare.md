# Cloudflare: the static app

The app also runs on Cloudflare, at <https://bujo.sathishkumar786-ml.workers.dev>.
Vercel stays the main host. Cloudflare serves the same build without the `api/` functions.

## Deploy

```
npm run deploy:cf
```

This runs `vite build`, then `scripts/cf-headers.mjs`, then `npx wrangler deploy` (wrangler is not a
dependency, so the script must call it through `npx`). Wrangler must be
logged in to the owner's account (`npx wrangler whoami`).

## What runs where

| Part | Vercel | Cloudflare |
|---|---|---|
| The app (every page, the journal on the device) | yes | yes |
| Security headers and CSP | `vercel.json` | `dist/_headers`, written from `vercel.json` |
| Deep links (`/anything` opens the app) | `rewrites` | `not_found_handling: single-page-application` |
| `api/sync`, `api/health-token`, `api/feedback` | yes | no: `/api/*` returns the app's HTML |
| Supabase sign-in | yes | only after the owner adds the Cloudflare URL to Supabase's redirect allow-list |

## Why these choices

| Question | Answer |
|---|---|
| Why Workers and not Pages | Wrangler 4.177 sends `pages project create` to Workers static assets and fails. Workers static assets is the current path and reads the same `_headers` file |
| Why the headers are generated | One source (`vercel.json`). A copy by hand would let the CSP drift between hosts. The script fails on a `source` that `_headers` cannot express |
| Why `/api` is not ported | The owner chose the static deploy (2026-12-24). Porting the three functions is a separate change and needs server keys in Cloudflare |

## Measured on the first deploy (2026-12-24)

- `/` and `/some/deep/path` answer 200 `text/html`.
- The served bundle is the built one (`index-CpkWfL8j.js` in both).
- The CSP, HSTS, `x-frame-options: DENY` and the other `vercel.json` headers are on `/`.
- `/assets/*` has `Cache-Control: public, max-age=31536000, immutable`.
- Chromium: the first-run screen draws with 0 console errors, and `?demo=1&view=cycle` draws the
  Cycle page (3027 characters in `#main`).
