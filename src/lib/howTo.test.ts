import { describe, expect, it } from 'vitest'
import { HOW_TO_DRAFTS, howToCard, howToId, isShown, linesFor, loggedBefore, SAFETY_LINE, type HowToDraft, type Line } from './howTo'
import { d } from './howToLine'
import { PROGRAMS } from './programs'
import { HOME_EXERCISES } from './homeExercises'
import { HOME_ROUTINES } from './homeProgramming'

/** A program row as the moves it holds (as `exerciseInfo.test.ts` reads it). */
function moves(row: string): string[] {
  const s = row.replace(/^(Warm-up|Finisher):\s*/, '')
  return s.startsWith('Superset:') ? s.slice('Superset:'.length).split(' + ').map((x) => x.trim()) : [s]
}

/** Every exercise in the built-in programs, the home routines and the home library. */
function builtIn(): string[] {
  const names = new Set<string>()
  for (const p of PROGRAMS) for (const w of p.weeks) for (const day of w.days) for (const x of day.exercises) for (const m of moves(x.name)) names.add(m)
  for (const r of HOME_ROUTINES) for (const id of r.items) names.add(HOME_EXERCISES.find((h) => h.id === id)!.name)
  for (const h of HOME_EXERCISES) names.add(h.name)
  return [...names]
}

const FIELDS = ['ready', 'breathe', 'feel', 'mistake', 'easier', 'harder'] as const
const allLines = (x: HowToDraft): Line[] => [...FIELDS.map((f) => x[f]), ...(x.steps ?? [])].filter((l): l is Line => !!l)

describe('How to do it', () => {
  // The rule the owner set: a new line is hidden until someone approves it.
  it('shows only approved lines on every built-in exercise, or no card at all', () => {
    for (const name of builtIn()) {
      const card = howToCard(name)
      if (!card) continue
      const l = linesFor(card.id)!
      const ok = new Set(allLines(l).filter(isShown).map((x) => x.text))
      const shown = [card.ready, ...card.steps, card.breathe, card.feel, card.mistake, card.easier, card.harder].filter(Boolean)
      for (const t of shown) expect(ok.has(t!), `${name}: "${t}" is not approved`).toBe(true)
    }
  })

  // Armed on a canary: an approved draft must appear, or the test above proves nothing.
  it('shows a draft once it has a name and a date, and not with only one of them', () => {
    const line = 'In on the way down, out as you push up.'
    expect(howToCard('Push-ups')!.breathe).toBeUndefined()
    expect(howToCard('Push-ups', { pushup: { breathe: d(line, 'Test Approver') } })!.breathe).toBeUndefined()
    expect(howToCard('Push-ups', { pushup: { breathe: d(line, 'Test Approver', '2027-01-05') } })!.breathe).toBe(line)
  })

  it('stores every draft as a draft, with no approval yet', () => {
    for (const [id, x] of Object.entries(HOW_TO_DRAFTS)) {
      for (const l of allLines(x)) {
        expect(l.source, id).toBe('draft')
        expect(isShown(l), `${id}: "${l.text}"`).toBe(false)
      }
    }
  })

  it('keys every draft by the id its card uses', () => {
    const used = new Set(builtIn().map(howToId))
    for (const id of Object.keys(HOW_TO_DRAFTS)) {
      expect(linesFor(id), id).not.toBeNull()
      expect(used.has(id), `${id} is not the card of any built-in exercise`).toBe(true)
    }
  })

  it('offers easier and harder versions that exist in the app, never itself', () => {
    for (const [id, x] of Object.entries(HOW_TO_DRAFTS)) {
      for (const l of [x.easier, x.harder]) {
        if (!l) continue
        const to = howToId(l.text)
        expect(to, `${id}: "${l.text}" is not in the app`).not.toBeNull()
        expect(to, id).not.toBe(id)
      }
    }
  })

  it('writes three steps at most, one line each, in plain punctuation', () => {
    for (const [id, x] of Object.entries(HOW_TO_DRAFTS)) {
      expect((x.steps ?? []).length, id).toBeLessThanOrEqual(3)
      for (const l of allLines(x)) {
        expect(l.text, id).not.toMatch(/[—–]/)
        // Not easier and harder: those are exercise names.
        if (l !== x.easier && l !== x.harder) expect(l.text.length, id).toBeGreaterThanOrEqual(12)
        expect(l.text, id).not.toMatch(/\b(cure|heal|treat|guarantee|burn fat|lose weight)\b/i)
      }
    }
  })

  it('keeps the safety line exactly as the task list gives it', () => {
    expect(SAFETY_LINE).toBe('Stop if you have chest pain or pressure, trouble breathing, dizziness, or sharp pain. Call emergency services for chest pain that does not go away. Ask your doctor before starting if you have a health condition or have not exercised in a while.')
  })

  it('opens closed once the journal holds a set of the exercise', () => {
    const w = (sets: string[], setRows = [] as { exercise: string }[]) => ({ workouts: [{ sets, setRows }] }) as never
    expect(loggedBefore({ workouts: [] }, 'Push-ups')).toBe(false)
    expect(loggedBefore(w(['Push-ups 3×12']), 'Push-ups')).toBe(true)
    expect(loggedBefore(w([], [{ exercise: 'push-up' }]), 'Push-ups')).toBe(true)
    expect(loggedBefore(w(['Wall push-ups 3×12']), 'Push-ups')).toBe(false)
  })

  it('gives the full-body home routine a card for every movement', () => {
    const full = HOME_ROUTINES.find((r) => r.id === 'fullbody')!
    for (const id of full.items) expect(howToCard(HOME_EXERCISES.find((h) => h.id === id)!.name), id).not.toBeNull()
  })

  // The review list: every draft, for the owner to read and approve.
  it('lists every draft in docs/exercise-drafts.md', async () => {
    const names = builtIn()
    const withCard = names.filter((n) => howToCard(n)).length
    const out = [
      '# Exercise card drafts',
      '',
      'Written by `src/lib/howTo.test.ts`. Do not edit by hand. Update with',
      '`npx vitest run src/lib/howTo.test.ts -u`.',
      '',
      'Every line below is NEW and is hidden in the app until it is approved.',
      'To approve a line, give it a name and a date in its data file:',
      "`d('text')` becomes `d('text', 'A. Name', '2027-01-05')`.",
      'Home movements are in `src/lib/howToDraftsHome.ts`, gym exercises in',
      '`src/lib/howToDraftsGym.ts`. Existing lines (steps, common mistakes and',
      'easier or harder versions already in the app, and the old tips) show now.',
      '',
      `- Built-in exercises: ${names.length}`,
      `- With a card now: ${withCard}`,
      `- With no card: ${names.length - withCard}`,
      `- Exercises with drafts: ${Object.keys(HOW_TO_DRAFTS).length}`,
      `- Draft lines: ${Object.values(HOW_TO_DRAFTS).reduce((a, x) => a + allLines(x).length, 0)}`,
      `- Approved draft lines: ${Object.values(HOW_TO_DRAFTS).reduce((a, x) => a + allLines(x).filter(isShown).length, 0)}`,
      '',
    ]
    const label = { ready: 'Get ready', breathe: 'Breathe', feel: 'You should feel it in', mistake: 'Common mistake', easier: 'Too hard?', harder: 'Too easy?' }
    for (const [id, x] of Object.entries(HOW_TO_DRAFTS).sort(([a], [b]) => a.localeCompare(b))) {
      out.push(`## ${linesFor(id)!.name} (\`${id}\`)`, '')
      if (x.ready) out.push(`- ${label.ready}: ${x.ready.text}`)
      if (x.steps) out.push(`- Do it: ${x.steps.map((s, i) => `${i + 1}. ${s.text}`).join(' ')}`)
      for (const f of ['breathe', 'feel', 'mistake', 'easier', 'harder'] as const) if (x[f]) out.push(`- ${label[f]}: ${x[f]!.text}`)
      out.push('')
    }
    await expect(out.join('\n')).toMatchFileSnapshot('../../docs/exercise-drafts.md')
  })
})
