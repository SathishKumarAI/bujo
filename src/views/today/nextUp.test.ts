import { describe, expect, it } from 'vitest'
import { emptyJournal } from '../../lib/storage'
import type { Entry } from '../../lib/types'
import { nextUps, OLD_TASK_LIMIT } from './nextUp'

const day = '2026-12-22'
// The journal's suggestions come last (rec-*); these tests are about the fixed order before them.
const notRec = (k: string) => !k.startsWith('rec-')
const task = (i: number, date: string): Entry => ({ id: `t${i}`, date, type: 'task', text: `t${i}`, status: 'open', important: false, memory: false, tags: [], createdAt: date })

describe('nextUps, the order the brief sets', () => {
  it('puts a running fast first, before old tasks and the evening check-in', () => {
    const data = { ...emptyJournal(), settings: { ...emptyJournal().settings, fastActiveStart: '2026-12-22T08:00:00' },
      entries: Array.from({ length: OLD_TASK_LIMIT + 1 }, (_, i) => task(i, '2026-12-01')) }
    const keys = nextUps(data, day, new Date('2026-12-22T19:00:00')).map((n) => n.key).filter(notRec)
    expect(keys).toEqual(['fast', 'old-tasks', 'check-in'])
  })

  // "More than ten": ten old tasks are not a suggestion, and today's own are never old.
  it('needs more than ten open tasks from EARLIER days', () => {
    const ten = Array.from({ length: OLD_TASK_LIMIT }, (_, i) => task(i, '2026-12-01'))
    const todays = Array.from({ length: 5 }, (_, i) => task(100 + i, day))
    const keys = nextUps({ ...emptyJournal(), entries: [...ten, ...todays] }, day, new Date('2026-12-22T09:00:00')).map((n) => n.key).filter(notRec)
    expect(keys).not.toContain('old-tasks')
  })

  it('asks for the check-in only after 6 p.m., and not once it is answered', () => {
    const at = (h: number) => new Date(`2026-12-22T${String(h).padStart(2, '0')}:00:00`)
    expect(nextUps(emptyJournal(), day, at(17)).map((n) => n.key).filter(notRec)).toEqual([])
    expect(nextUps(emptyJournal(), day, at(18)).map((n) => n.key).filter(notRec)).toEqual(['check-in'])
    const done = { ...emptyJournal(), metrics: [{ date: day, mood: 5, stress: 5, energy: 5 }] }
    expect(nextUps(done, day, at(20))).toEqual([])
  })

  // 2026-12-22 is a Tuesday; the week (Sunday start) ends Saturday 12-26.
  it('puts an event dated today right after a fast, and never one from another day', () => {
    const ev = (id: string, date: string, text: string): Entry => ({ ...task(0, date), id, type: 'event', text })
    const data = { ...emptyJournal(), settings: { ...emptyJournal().settings, fastActiveStart: '2026-12-22T08:00:00' },
      entries: [ev('e1', day, 'Dentist at 3pm'), ev('e2', '2026-12-23', 'Gym'), ...Array.from({ length: OLD_TASK_LIMIT + 1 }, (_, i) => task(i, '2026-12-01'))] }
    const ups = nextUps(data, day, new Date('2026-12-22T09:00:00'))
    expect(ups.map((n) => n.key).filter(notRec)).toEqual(['fast', 'event-e1', 'old-tasks'])
    expect(ups[1].title).toBe('Dentist at 3pm today')
  })

  it('offers the weekly review only on the last day of the week, before old tasks', () => {
    const old = Array.from({ length: OLD_TASK_LIMIT + 1 }, (_, i) => task(i, '2026-12-01'))
    const keysOn = (d: string, weekStart: 0 | 1) => nextUps({ ...emptyJournal(), entries: old, settings: { ...emptyJournal().settings, weekStart } }, d, new Date(`${d}T09:00:00`)).map((n) => n.key).filter(notRec)
    expect(keysOn('2026-12-26', 0)).toEqual(['weekly-review', 'old-tasks'])
    expect(keysOn(day, 0)).toEqual(['old-tasks'])
    // A Monday-start week ends on Sunday.
    expect(keysOn('2026-12-27', 1)).toEqual(['weekly-review', 'old-tasks'])
    expect(keysOn('2026-12-26', 1)).toEqual(['old-tasks'])
  })

  // The desktop corner menu's badge is gone; its suggestions must still reach a person.
  // Eight entries on eight different days: one day alone is a new journal and asks for no backup.
  it('ends with the journal suggestions the corner badge used to carry', () => {
    const data = { ...emptyJournal(), entries: Array.from({ length: 8 }, (_, i) => task(i, `2026-12-0${i + 1}`)) }
    const ups = nextUps(data, day, new Date('2026-12-22T09:00:00'))
    expect(ups.map((n) => n.key)).toEqual(['rec-backup', 'rec-reminder'])
    expect(ups[0].action).toEqual({ label: 'Open Settings', to: 'settings' })
    expect(ups[0].title.endsWith('.')).toBe(false)
  })
})
