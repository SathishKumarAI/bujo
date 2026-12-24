/**
 * "How this works" gate (Task 14): every page has the button, every panel
 * fits one screen at the largest text size, and every control a step names
 * is on that page.
 *
 *   BUJO_URL=http://127.0.0.1:4426 node scripts/page-help-names.mjs
 *
 * Why a browser and not a component test: the names are checked against the
 * page as a person meets it, with the sample journal, so a button that only
 * draws with data (Plan's "Move to today") is there to find. Rendering every
 * view in jsdom would need the store, the layout measurements and the lazy
 * routes, and jsdom draws the stacked layout (CLAUDE.md), not this one.
 *
 * The names come from the open panel itself: `PageHelp` draws each [named]
 * control of `lib/guide.ts` in <strong>, so this file has no copy of them.
 *
 * A name matches a control (any role in the accessibility tree, a heading
 * too) whose accessible name IS the name or STARTS with it and a space or a
 * comma: "Day 1" is the button "Day 1 Push, next up". A name that is not on
 * the page yet (Set done, behind Start workout) is looked for again after
 * pressing the last name the steps found before it: the steps are walked the
 * way a person follows them.
 *
 * Checks, and where:
 *   1440 x 900 and 390 x 844, text size M: the button is on every page, at
 *     least 44 by 44; Escape closes the panel and focus is back on it.
 *   390 x 844: the page name in the phone bar is not cut (the title is not in
 *     `main`, so `clipped-text.mjs` cannot see it).
 *   1440 x 900, text size M: every named control is on its page.
 *   1440 x 900 and 390 x 844, text size XL (1.25): the panel does not scroll.
 */
import { createRequire } from 'node:module'
import { VIEW_IDS } from './view-ids.mjs'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('This script needs Playwright: npm i -D --no-save playwright && npx playwright install chromium')
  process.exit(1)
}

const BASE = process.env.BUJO_URL ?? 'http://localhost:4173'
// `help` is the guide itself and `trackers` forwards to Today (`lib/guide.ts` UNGUIDED).
const VIEWS = VIEW_IDS.filter((v) => v !== 'help' && v !== 'trackers')
// A Today or Insights tab speaks with its page's entry, so its names are checked there.
const OWN_ENTRY = (v) => !v.includes('-')
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const XL = 1.25

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: DESKTOP })
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
const explore = page.locator('button', { hasText: /Explore with sample data/ })
if (await explore.count()) { await explore.first().click(); await page.waitForTimeout(1500) }
const bytes = await page.evaluate(() => (localStorage['bujo:data'] ?? '').length)
if (bytes < 20000) {
  console.error(`Journal is ${bytes} bytes: the sample data did not load. Refusing to pass on an empty app.`)
  await browser.close()
  process.exit(1)
}
const title = await page.title()
if (!title.startsWith('bujo') && !title.startsWith('Cadence')) {
  console.error(`${BASE} serves "${title}", not this app.`)
  await browser.close()
  process.exit(1)
}

const failures = []
const sheetPages = new Set()
const fail = (msg) => { failures.push(msg); console.error(`  FAIL ${msg}`) }

async function setScale(scale) {
  await page.evaluate((s) => {
    const d = JSON.parse(localStorage['bujo:data'])
    d.settings.fontScale = s
    localStorage['bujo:data'] = JSON.stringify(d)
  }, scale)
}

async function go(view) {
  await page.goto(`${BASE}/?view=${view}`, { waitUntil: 'networkidle' })
  await page.locator('#main').waitFor({ timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(400)
  await page.evaluate(() => window.dispatchEvent(new Event('bujo:reveal-lazy')))
  await page.waitForTimeout(150)
}

/** The one visible "How this works" button, or null. */
async function helpButton() {
  const all = page.locator('[data-page-help]')
  for (let i = 0; i < await all.count(); i++) if (await all.nth(i).isVisible()) return all.nth(i)
  return null
}

/** Every [role, name] in the accessibility tree outside an open dialog. */
async function controls() {
  const yml = await page.locator('body').ariaSnapshot()
  const out = []
  for (const line of yml.split('\n')) {
    const m = /^\s*- (\w+) ("(?:[^"\\]|\\.)*")/.exec(line)
    if (m) out.push({ role: m[1], name: JSON.parse(m[2]) })
  }
  return out
}
const matches = (name, q) => name === q || name.startsWith(`${q} `) || name.startsWith(`${q},`)

/** Opens the panel, measures it, closes it with Escape. Returns its steps' names. */
async function openPanel(view, label, { fit }) {
  let btn = await helpButton()
  let viaSheet = false
  if (!btn && label === 'phone') {
    // `PHONE_NO_ROOM` (`shell/PageHelp.tsx`): no room in the bar, so the help
    // is the first row of the sheet the page name opens.
    await page.locator('.phone-bar .bar-title').click().catch(() => {})
    const row = page.locator('[role="dialog"] [data-page-help-row] button')
    await row.waitFor({ timeout: 3000 }).catch(() => {})
    if (await row.count()) { btn = row.first(); viaSheet = true; sheetPages.add(view) }
  }
  if (!btn) { fail(`${label} · ${view}: no "How this works" button`); return null }
  const box = await btn.boundingBox()
  if (!box || box.width < 43.5 || box.height < 43.5) fail(`${label} · ${view}: the button is ${box?.width}x${box?.height}px, under 44`)
  const before = await page.locator('[role="dialog"]').count()
  await btn.click()
  const dialog = page.locator('[role="dialog"]').last()
  await dialog.waitFor({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(350) // the slide-in
  const steps = await dialog.locator('.page-help-body ol li').evaluateAll((lis) =>
    lis.map((li) => [...li.querySelectorAll('strong')].map((s) => s.textContent.trim())))
  if (!steps.length) fail(`${label} · ${view}: the panel has no steps`)
  if (fit) {
    // The desktop panel scrolls itself; the phone sheet scrolls its body.
    const over = await dialog.evaluate((d) => {
      const s = d.querySelector('[tabindex="0"]') ?? d
      return { need: s.scrollHeight, have: s.clientHeight }
    })
    if (over.need > over.have + 1) fail(`${label} · ${view}: the panel scrolls at text size XL (${over.need}px in ${over.have}px)`)
    else console.log(`  ${label} · ${view}: fits, ${over.need} of ${over.have}px`)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  if (await page.locator('[role="dialog"]').count() > before) fail(`${label} · ${view}: Escape did not close the panel`)
  const back = await page.evaluate((sheet) => {
    const a = document.activeElement
    return !!a && (sheet ? !!a.closest('[data-page-help-row]') : a.hasAttribute('data-page-help'))
  }, viaSheet)
  if (!back) fail(`${label} · ${view}: focus did not go back to the button`)
  return steps
}

/** Walks the steps: each name must be on the page, pressing earlier names to reach it. */
async function checkNames(view, steps) {
  let found = []
  const pressedNames = new Set()
  let tree = await controls()
  for (const [i, names] of steps.entries()) {
    for (const q of names) {
      let hit = tree.find((c) => matches(c.name, q))
      while (!hit) {
        const opener = [...found].reverse().find((f) => !pressedNames.has(f.q))
        if (!opener) break
        pressedNames.add(opener.q)
        await page.getByRole(opener.role, { name: opener.name, exact: true }).first().click().catch(() => {})
        await page.waitForTimeout(500)
        tree = await controls()
        hit = tree.find((c) => matches(c.name, q))
      }
      if (!hit) fail(`${view}: step ${i + 1} names "${q}", and no control on the page has that name`)
      else found.push({ q, role: hit.role, name: hit.name })
    }
  }
  console.log(`  ${view}: ${found.length} named controls found`)
}

// Pass 1, text size M.
await setScale(1)
for (const vp of [DESKTOP, PHONE]) {
  await page.setViewportSize(vp)
  const label = vp === PHONE ? 'phone' : 'desktop'
  console.log(`${label}, text size M`)
  for (const view of VIEWS) {
    await go(view)
    if (vp === PHONE) {
      const cut = await page.evaluate(() => {
        const t = document.querySelector('.phone-bar .bar-title .truncate') ?? document.querySelector('.phone-bar h1:not(.sr-only)')
        return t ? { text: t.textContent, need: t.scrollWidth, have: t.clientWidth } : null
      })
      if (cut && cut.need > cut.have + 1) fail(`phone · ${view}: the page name "${cut.text}" is cut, ${cut.have}px of ${cut.need}px`)
    }
    const steps = await openPanel(view, label, { fit: false })
    if (steps && vp === DESKTOP && OWN_ENTRY(view)) await checkNames(view, steps)
  }
}

// Pass 2, text size XL: one screen, no scroll.
await setScale(XL)
for (const vp of [DESKTOP, PHONE]) {
  await page.setViewportSize(vp)
  const label = vp === PHONE ? 'phone' : 'desktop'
  console.log(`${label}, text size XL`)
  for (const view of VIEWS.filter(OWN_ENTRY)) {
    await go(view)
    await openPanel(view, label, { fit: true })
  }
}
await setScale(1)
await browser.close()
if (sheetPages.size) console.log(`\nPhone, from the page sheet (no room in the bar): ${[...sheetPages].join(', ')}`)

if (failures.length) {
  console.error(`\n${failures.length} problems with "How this works". Fix the step in lib/guide.ts to use the words on the control, or fix the page.`)
  process.exit(1)
}
console.log(`\n"How this works" is on all ${VIEWS.length} views, every named control is on its page, and every panel fits one screen at text size XL.`)
