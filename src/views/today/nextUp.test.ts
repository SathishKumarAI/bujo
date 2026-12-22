import { describe, expect, it } from 'vitest'
import { emptyJournal } from '../../lib/storage'
import type { Entry } from '../../lib/types'
import { nextUps, OLD_TASK_LIMIT } from './nextUp'

const day = '2026-12-22'
const task = (i: number, date: string): Entry => ({ id: `t${i}`, date, type: 'task', text: `t${i}`, status: 'open', important: false, memory: false, tags: [], createdAt: date })

describe('nextUps, the order the brief sets', () => {
  it('puts a running fast first, before old tasks and the evening check-in', () => {
    const data = { ...emptyJournal(), settings: { ...emptyJournal().settings, fastActiveStart: '2026-12-22T08:00:00' },
      entries: Array.from({ length: OLD_TASK_LIMIT + 1 }, (_, i) => task(i, '2026-12-01')) }
    const keys = nextUps(data, day, new Date('2026-12-22T19:00:00')).map((n) => n.key)
    expect(keys).toEqual(['fast', 'old-tasks', 'check-in'])
  })

  // "More than ten": ten old tasks are not a suggestion, and today's own are never old.
  it('needs more than ten open tasks from EARLIER days', () => {
    const ten = Array.from({ length: OLD_TASK_LIMIT }, (_, i) => task(i, '2026-12-01'))
    const todays = Array.from({ length: 5 }, (_, i) => task(100 + i, day))
    const keys = nextUps({ ...emptyJournal(), entries: [...ten, ...todays] }, day, new Date('2026-12-22T09:00:00')).map((n) => n.key)
    expect(keys).not.toContain('old-tasks')
  })

  it('asks for the check-in only after 6 p.m., and not once it is answered', () => {
    const at = (h: number) => new Date(`2026-12-22T${String(h).padStart(2, '0')}:00:00`)
    expect(nextUps(emptyJournal(), day, at(17)).map((n) => n.key)).toEqual([])
    expect(nextUps(emptyJournal(), day, at(18)).map((n) => n.key)).toEqual(['check-in'])
    const done = { ...emptyJournal(), metrics: [{ date: day, mood: 5, stress: 5, energy: 5 }] }
    expect(nextUps(done, day, at(20))).toEqual([])
  })
})
