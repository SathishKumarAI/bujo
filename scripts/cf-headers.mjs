// Writes dist/_headers for Cloudflare Pages from vercel.json's `headers`.
//
// Owns: turning Vercel's header rules into Cloudflare's _headers format.
// Does not own: the header values. vercel.json is the one source, so the CSP
// cannot drift between the two hosts. The SPA fallback needs no file: Pages
// serves index.html for an unknown path when the build has no 404.html.
import { readFileSync, writeFileSync } from 'node:fs'

const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8'))
// Vercel's `/(.*)` and `/assets/(.*)` are Cloudflare's `/*` and `/assets/*`.
const toPath = (source) => source.replace('(.*)', '*')
const out = headers
  .map(({ source, headers: hs }) => [toPath(source), ...hs.map((h) => `  ${h.key}: ${h.value}`)].join('\n'))
  .join('\n\n')
if (headers.some((r) => !/^\/[^()]*(\(\.\*\))?$/.test(r.source))) throw new Error('cf-headers: a vercel.json source has a pattern _headers cannot express')
writeFileSync('dist/_headers', out + '\n')
console.log(`cf-headers: ${headers.length} rules written to dist/_headers`)
