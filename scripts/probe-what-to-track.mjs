// Task 5's "Done when": with only Habits and Mood on in Settings › What to
// track, no other section appears in the menus, on Today or in search. Seeds
// the demo journal, turns every other switch off, then walks every menu at
// 1440 and 390, searches ten words in Search or add and in the guide, and
// reads Today. Fails on any item that names a hidden page.
//
// DUMP=<file> instead writes every menu item with everything on, so two
// builds (main and this branch) can be compared as JSON.
//
//   BUJO_URL=http://127.0.0.1:4401 node scripts/probe-what-to-track.mjs
//   BUJO_URL=http://127.0.0.1:4401 DUMP=menus.json node scripts/probe-what-to-track.mjs
//   SHOTS=<dir> also saves the menus and Settings' What to track group.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const BASE = process.env.BUJO_URL ?? 'http://127.0.0.1:4173'
const DUMP = process.env.DUMP
const SHOTS = process.env.SHOTS
const TERMS = ['pickleball', 'nutrition', 'goals', 'workout', 'reading', 'plan', 'cycle', 'recovery', 'focus', 'challenge']
// Every page and section label a hidden pick owns, as the menus spell them.
const HIDDEN = ['Plan', 'Body', 'Mind', 'Week', 'Month', 'Goals', 'Challenges', 'Fitness', 'Cardio', 'Strength', 'Program',
  'Pickleball', 'Pull-ups', 'Home workout', 'Coaching', 'Nutrition', 'Recovery', 'Cycle', 'History', 'Guides', 'Mindset',
  'Reading', 'Collections', 'Focus', 'Training', 'Tasks', 'Task trends', 'Log', 'Hypertrophy', 'Trainer', 'All workouts']
const hiddenIn = (text) => HIDDEN.filter((h) => new RegExp(`(^|[^\\w-])${h}($|[^\\w-])`, 'i').test(text))

const browser = await chromium.launch()
const found = []
const out = {}

async function open(width, height, tracks) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    localStorage.setItem('bujo:onboarded', '1')
    if (!localStorage.getItem('bujo:data')) localStorage.setItem('bujo:data', JSON.stringify({ settings: { storageMode: 'local', theme: 'mocha' } }))
  })
  await page.goto(`${BASE}?demo=1`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.evaluate((tracks) => {
    const d = JSON.parse(localStorage.getItem('bujo:data') ?? '{}')
    if (!d.entries?.length) throw new Error('the demo journal did not seed')
    if (tracks) Object.assign(d.settings, { tracks, cycleTrackerEnabled: false, nofapEnabled: false })
    localStorage.setItem('bujo:data', JSON.stringify(d))
  }, tracks)
  await go(page, 'today')
  return { ctx, page }
}

async function go(page, view) {
  await page.goto(`${BASE}?view=${view}`, { waitUntil: 'networkidle' })
  await page.locator('#main').waitFor()
  await page.waitForTimeout(400)
}

/** Every visible link and button inside every visible nav, as text. */
const navItems = (page) => page.evaluate(() => [...document.querySelectorAll('nav')]
  .filter((n) => n.getBoundingClientRect().height > 0)
  .flatMap((n) => [...n.querySelectorAll('a, button')].filter((e) => e.getBoundingClientRect().height > 0)
    .map((e) => `${n.getAttribute('aria-label') ?? 'nav'}: ${(e.getAttribute('aria-label') || e.textContent || '').trim()}`)))

// Today's own subtitle, not the Log tab (a phone's name for Today's Tasks).
const NOT_A_PAGE = new Set(['Your daily log'])

function check(where, items) {
  for (const it of items.filter((i) => !NOT_A_PAGE.has(i))) for (const h of hiddenIn(it.replace(/^[^:]*: /, ''))) found.push(`${where} · "${it}" names ${h}`)
}

async function menus(page, phone) {
  const tag = phone ? '390' : '1440'
  const top = await navItems(page)
  out[`${tag} today nav`] = top
  // Each section the top or bottom bar offers, and every tab row it opens.
  const sections = top.filter((t) => t.startsWith('Sections: ')).map((t) => t.slice(10)).filter((t) => t !== 'Settings')
  for (const s of sections) {
    await page.locator('nav[aria-label="Sections"]:visible a').filter({ hasText: new RegExp(`^\\s*${s}\\s*$`) }).first().click()
    await page.waitForTimeout(500)
    // A phone's tap on the current section opens its sheet: read it, close it.
    const sheet = page.getByRole('dialog')
    if (await sheet.count()) { out[`${tag} ${s} sheet`] = await sheet.locator('button, a').allInnerTexts(); await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    await page.waitForTimeout(500)
    out[`${tag} ${s} nav`] = await navItems(page)
    // Body's training row folds kinds behind "All workouts".
    const more = page.getByRole('button', { name: 'All workouts' })
    if (await more.count()) { await more.click(); out[`${tag} ${s} nav, all workouts`] = await navItems(page) }
  }
  if (phone) {
    await go(page, 'today')
    await page.getByRole('button', { name: 'All pages' }).first().click()
    const sheet = page.getByRole('dialog')
    await sheet.waitFor()
    out[`${tag} All pages`] = await sheet.locator('button, a').allInnerTexts()
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/all-pages-${tag}.png` })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    // The menu's Suggestions open pages too.
    await page.getByRole('button', { name: /^Menu/ }).first().click()
    await page.getByRole('dialog').waitFor()
    out[`${tag} Menu`] = await page.getByRole('dialog').locator('button, a').allInnerTexts()
    await page.keyboard.press('Escape')
  }
  if (SHOTS && !DUMP) { await go(page, 'today'); await page.screenshot({ path: `${SHOTS}/menus-habits-mood-${tag}.png` }) }
}

async function palette(page, tag) {
  await go(page, 'today')
  await page.getByRole('button', { name: 'Search or add' }).first().click()
  const box = page.getByRole('dialog', { name: 'Search or add' })
  await box.waitFor()
  const rows = () => box.locator('button').allInnerTexts()
  out[`${tag} palette, empty`] = await rows()
  if (DUMP) return
  for (const t of TERMS) {
    await box.getByRole('textbox', { name: 'Search or add' }).fill(t)
    await page.waitForTimeout(250)
    out[`${tag} palette "${t}"`] = (await rows()).concat(await box.locator('[role="status"]').allInnerTexts())
  }
}

async function guide(page, tag, phone) {
  await go(page, 'help')
  const field = phone ? page.locator('.help-search input') : page.getByRole('searchbox', { name: 'Search the guide' })
  const opens = () => page.locator(phone ? '#main .help-open' : '#main button', { hasText: /^Open / }).allInnerTexts()
  for (const t of TERMS) {
    await field.fill(t)
    await page.waitForTimeout(250)
    out[`${tag} guide "${t}"`] = (await opens()).map((s) => s.trim())
  }
  // Canary: an everything-on journal must find Pickleball by this route.
}

async function today(page, tag) {
  for (const v of ['today', 'today-checkin', 'today-notes']) {
    await go(page, v)
    out[`${tag} ${v} cards`] = await page.locator('#main h2, #main h3, header p').allInnerTexts()
  }
}

if (DUMP) {
  for (const [w, h, phone] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, page } = await open(w, h, null)
    await menus(page, phone)
    await palette(page, String(w))
    await ctx.close()
  }
  writeFileSync(DUMP, JSON.stringify(out, null, 1))
  console.log(`wrote ${Object.keys(out).length} lists to ${DUMP}`)
} else {
  // Canary first: with everything on, the same walk DOES find hidden words,
  // so a clean run below is the switches working, not a walk that saw nothing.
  {
    const { ctx, page } = await open(1440, 900, null)
    await guide(page, 'canary', false)
    const hits = Object.values(out).flat().flatMap(hiddenIn).length
    if (hits === 0) { console.error('canary: the everything-on guide search found no hidden word; the probe is blind'); process.exit(1) }
    for (const k of Object.keys(out)) delete out[k]
    await ctx.close()
  }
  for (const [w, h, phone] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, page } = await open(w, h, ['habits', 'mood'])
    await menus(page, phone)
    await palette(page, String(w))
    await guide(page, String(w), phone)
    await today(page, String(w))
    if (SHOTS) {
      await go(page, 'settings')
      const group = page.getByRole('region', { name: 'What to track' })
      await group.scrollIntoViewIfNeeded()
      await group.screenshot({ path: `${SHOTS}/settings-what-to-track-${w}.png` })
      await go(page, 'pickleball')
      await page.screenshot({ path: `${SHOTS}/deep-link-pickleball-${w}.png` })
    }
    // A deep link to a hidden page opens Settings with its switch named.
    await go(page, 'pickleball')
    const note = await page.getByRole('status').filter({ hasText: 'Turn on Exercise to see this page.' }).count()
    const ringed = await page.locator('[data-wanted]').allInnerTexts()
    out[`${w} deep link ?view=pickleball`] = [`note ${note}`, ...ringed]
    if (note !== 1 || !ringed[0]?.startsWith('Exercise')) found.push(`${w} · ?view=pickleball did not open What to track on Exercise`)
    await ctx.close()
  }
  for (const [k, v] of Object.entries(out)) if (!k.includes('deep link')) check(k, v)
  for (const [k, v] of Object.entries(out)) console.log(`${k}: ${JSON.stringify(v)}`)
  console.log(found.length ? `\nFAIL, ${found.length} hidden items shown:\n${found.join('\n')}` : `\nOK: ${Object.keys(out).length} lists, no hidden page in any menu, search or Today card.`)
  if (found.length) process.exitCode = 1
}
await browser.close()
