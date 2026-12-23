# Supply chain

Scope: `package.json`, `package-lock.json`, `npm audit`, install scripts,
`.github/workflows/*.yml`. `npm audit fix` was NOT run.

What is already good:

- `package-lock.json` is tracked. All 1247 `resolved` URLs point at
  `registry.npmjs.org`. No git or tarball URL.
- The browser-gate tools are pinned in CI:
  `npm i -D --no-save playwright@1.64.1 @axe-core/playwright@4.14.0`
  (`.github/workflows/a11y.yml:111`, `:204`).
- No workflow uses `pull_request_target`.
- The deployed bundle holds only `react`, `recharts`, `radix-ui`, `motion`,
  `three`, `@supabase/supabase-js` and small helpers.

## SUP-1 · Medium · Production tree: 1 critical, 5 high, 1 moderate

**Evidence** (`npm audit --omit=dev`, exit 1)

| Severity | Package | Installed | Pulled in by | Where it runs |
|---|---|---|---|---|
| Critical | `vite` 8.0.0 to 8.1.6 (launch-editor command injection on Windows) | 8.0.16 | `@tailwindcss/vite` | Dev server and build, not the browser |
| High | `postcss` up to 8.5.22 (sourceMappingURL file read) | 8.5.15 | `vite` | Build |
| High | `nanoid` up to 3.3.17 (loop on bad size) | 3.3.12 | `postcss` | Build |
| High | `source-map-js` 1.0.0 to 1.2.1 (DoS) | | `postcss` | Build |
| High | `undici` up to 6.29.0 (Set-Cookie header issues) | 6.26.0 | `@vercel/blob` | `api/sync.ts` function |
| High | `es-toolkit` 1.26.0 to 1.53.0 (`compat.template` injection) | 1.47.0 | `recharts` | Browser, but `template` is not called |
| Moderate | `terser` 5.0.0 to 5.51.2 (sourcesContent leak) | | build | Build |

- `vite` shows as production only because `@tailwindcss/vite` and
  `tailwindcss` are in `dependencies`, not `devDependencies`.

**Impact**

- The critical item is real on this Windows machine: the dev server's
  "open in editor" endpoint can run a command. The dev server binds
  `127.0.0.1:5199`, so a hostile page in the same browser is the path.
- The `undici` items do not apply to `@vercel/blob`'s fixed calls to the blob
  API. `es-toolkit` `template` is not reached by Recharts code paths used here.

**Fix**

- `npm i -D vite@^8.1.7` (or the current 8.x), then `npm i recharts@latest`
  and `npm i @vercel/blob@latest` to lift `es-toolkit` and `undici`.
- Move `@tailwindcss/vite` and `tailwindcss` to `devDependencies` so the
  production audit shows what ships.

**How to verify the fix**

- `npm audit --omit=dev` exits 0 or lists only accepted items.
- `npm run verify` exits 0.

## SUP-2 · Low · Full tree: 3 critical, 23 high, 35 moderate, 9 low

**Evidence** (`npm audit`, exit 1): 70 advisories. Top items:

| Severity | Package | Via |
|---|---|---|
| Critical | `cross-spawn` 7.0.0 to 7.1.0 (Windows command injection) | dev tooling |
| Critical | `proxy-addr` 1.1.0 to 2.0.7 (IP spoofing) | `shadcn` / MCP tooling |
| Critical | `vite` | see SUP-1 |
| High | `pdfjs-dist` < 6.2.108 (JS execution on opening a PDF) | `@sentropic/graphify` → `officeparser` |
| High | `@modelcontextprotocol/sdk` <= 1.31.0 | `shadcn` |
| High | `@xmldom/xmldom`, `parse5`, `ws`, `zod`, `js-yaml`, `brace-expansion`, `fast-uri`, `ip-address`, `body-parser` | dev tooling |
| Moderate | `@vitest/mocker` (path traversal, code injection via mock registration) | `vitest` 4.1.8 |

**Impact**

- None of these ship to the browser. They run on the developer machine and
  in CI. `graphify` parsing a hostile PDF is the one with a code-execution
  path, and it only reads this repo.

**Fix**

- `npm i -D vitest@latest @vitest/coverage-v8@latest shadcn@latest typescript-eslint@latest`
  and `@sentropic/graphify@0.19.1` (major). Re-run `npm audit`.
- `vite-plugin-pwa` 1.2.0 and later pull an old `glob` through
  `workbox-build`; accept until upstream moves.

**How to verify the fix**

- `npm audit` counts go down; `npm run verify` exits 0.

## SUP-3 · Low · Actions pinned by tag; three workflows set no permissions

**Evidence**

- `actions/checkout@v4`, `actions/setup-node@v4`, `actions/cache@v4` in
  `a11y.yml`, `ci.yml`, `docs-guard.yml`, `screenshots.yml` (11 `uses:`).
- Only `screenshots.yml:14` has a `permissions:` block (`contents: write`).

**Impact**

- A moved tag changes what CI runs with no commit. A job with no
  `permissions:` gets the repository default token scope, which can be write.

**Fix**

- Add `permissions: { contents: read }` at the top of `a11y.yml`, `ci.yml`,
  `docs-guard.yml`. Pin each action to a full commit SHA with the tag in a
  comment.

**How to verify the fix**

- `grep -L "^permissions:" .github/workflows/*.yml` prints nothing.

## SUP-4 · Info · 14 install scripts not in `allowScripts`

- `npm ci` (npm 11.16.0) warned: 14 packages have install scripts not
  covered by `allowScripts`: `protobufjs`, `tesseract.js` and 12
  `tree-sitter-*` (all from `@sentropic/graphify`, a dev dependency).
- No runtime dependency has an install script. Keep it that way: approve
  scripts one by one with `npm approve-scripts <pkg>` only when needed.
