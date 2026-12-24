import { describe, it, expect } from 'vitest'
import { foldRepeats, repeatedTasks } from './repeatedTasks'
import { migrationCounts } from './bullets'
import type { Entry } from './types'

const t = (id: string, date: string, text = 'Get camp new food', extra: Partial<Entry> = {}): Entry => ({
  id, date, type: 'task', text, status: 'open', important: false, memory: false, tags: [], createdAt: date, ...extra,
})

/** "Get camp new food" open on four days in a row, as reported. */
const four = [t('a', '2026-12-01'), t('b', '2026-12-02'), t('c', '2026-12-03'), t('d', '2026-12-04', 'get camp new food ')]

describe('repeatedTasks', () => {
  it('finds one group of four, oldest first, ignoring case and spaces', () => {
    expect(repeatedTasks(four).map((g) => g.map((e) => e.id))).toEqual([['a', 'b', 'c', 'd']])
  })

  it('needs days in a row: a gap of two days splits the group', () => {
    const split = [t('a', '2026-12-01'), t('b', '2026-12-02'), t('c', '2026-12-05')]
    expect(repeatedTasks(split).map((g) => g.map((e) => e.id))).toEqual([['a', 'b']])
  })

  it('leaves done tasks, other kinds, collections and repeat-rule copies alone', () => {
    const mixed = [
      t('a', '2026-12-01'), t('b', '2026-12-02', undefined, { status: 'done' }),
      t('c', '2026-12-01', 'Vitamins', { recurringId: 'r' }), t('d', '2026-12-02', 'Vitamins', { recurringId: 'r' }),
      t('e', '2026-12-01', 'Book', { collection: 'x' }), t('f', '2026-12-02', 'Book', { collection: 'x' }),
    ]
    expect(repeatedTasks(mixed)).toEqual([])
  })
})

describe('foldRepeats', () => {
  it('keeps the newest open, marks the others moved, deletes nothing', () => {
    const out = foldRepeats(four, repeatedTasks(four))
    expect(out).toHaveLength(4)
    expect(out.map((e) => e.status)).toEqual(['migrated', 'migrated', 'migrated', 'open'])
    expect(out.map((e) => e.originId)).toEqual([undefined, 'a', 'a', 'a'])
    // Plan reads the fold as one task moved three times.
    const [thread] = migrationCounts(out)
    expect(thread.count).toBe(3)
    expect(thread.current.id).toBe('d')
  })
})
