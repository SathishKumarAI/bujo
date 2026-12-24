// Task 4's "Done when": someone new marks a first habit within 60 seconds and
// answers one question. A FRESH profile (no localStorage) loads the app, picks
// Habits, presses Start and marks the first habit on Today, once by mouse and
// once by keyboard alone. Prints the time and the presses for each, and saves
// screenshots when SHOTS is set.
//
//   BUJO_URL=http://127.0.0.1:4361 SHOTS=<dir> node scripts/probe-first-habit.mjs
import { chromium } from 'playwright'

const BASE = process.env.BUJO_URL ?? 'http://127.0.0.1:4173'
const SHOTS = process.env.SHOTS
const browser = await chromium.launch()
let failed = false

async function fresh(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  const page = await ctx.newPage()
  await page.goto(BASE, { waitUntil: 'load' })
  await page.getByRole('group', { name: 'What do you want to keep track of?' }).waitFor()
  return { ctx, page }
}

const marked = (page) => page.locator('#main button[aria-pressed="true"]', { hasText: 'Drink water' })

async function mouse() {
  const { ctx, page } = await fresh(1440, 900)
  const t0 = Date.now()
  let clicks = 0
  await page.getByRole('button', { name: /^Habits/ }).click(); clicks++
  await page.getByRole('button', { name: 'Start' }).click(); clicks++
  await page.locator('#main button[aria-pressed]', { hasText: 'Drink water' }).click(); clicks++
  await marked(page).waitFor({ timeout: 10000 })
  const ms = Date.now() - t0
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/today-after-welcome-1440.png` })
  await ctx.close()
  return { ms, presses: clicks }
}

async function keyboard() {
  const { ctx, page } = await fresh(1440, 900)
  const t0 = Date.now()
  let keys = 0
  const press = async (k) => { await page.keyboard.press(k); keys++ }
  // The focused BUTTON's text: the body's text holds every word on the page.
  const focusedText = () => page.evaluate(() => (document.activeElement?.tagName === 'BUTTON' ? document.activeElement.textContent : '') ?? '')
  // Tab to Habits, the first choice.
  for (let i = 0; i < 10 && !(await focusedText()).startsWith('Habits'); i++) await press('Tab')
  await press('Space')
  for (let i = 0; i < 10 && (await focusedText()) !== 'Start'; i++) await press('Tab')
  await press('Enter')
  await page.locator('#main button[aria-pressed]', { hasText: 'Drink water' }).waitFor()
  for (let i = 0; i < 60 && !(await focusedText()).includes('Drink water'); i++) await press('Tab')
  await press('Space')
  await marked(page).waitFor({ timeout: 10000 })
  const ms = Date.now() - t0
  await ctx.close()
  return { ms, presses: keys }
}

async function shots() {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const { ctx, page } = await fresh(w, h)
    await page.waitForTimeout(800) // let the first paint's transitions settle
    await page.screenshot({ path: `${SHOTS}/welcome-${w}.png`, fullPage: true })
    await ctx.close()
  }
  const { ctx, page } = await fresh(390, 844)
  await page.getByRole('button', { name: /^Habits/ }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.locator('#main button[aria-pressed]', { hasText: 'Drink water' }).waitFor()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${SHOTS}/today-after-welcome-390.png` })
  await ctx.close()
}

for (const [name, run] of [['mouse', mouse], ['keyboard', keyboard]]) {
  try {
    const r = await run()
    const ok = r.ms < 60000
    if (!ok) failed = true
    console.log(`${name}: ${(r.ms / 1000).toFixed(2)}s, ${r.presses} presses, ${ok ? 'within' : 'OVER'} 60s`)
  } catch (e) {
    failed = true
    console.log(`${name}: FAILED: ${e.message.split('\n')[0]}`)
  }
}
if (SHOTS) await shots()
await browser.close()
process.exit(failed ? 1 : 0)
