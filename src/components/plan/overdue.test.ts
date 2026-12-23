import { describe, expect, it } from 'vitest'
import { groupByAge, overdueRows } from './overdue'
import { isOverdueTask } from '../../lib/bullets'
import type { Entry } from '../../lib/types'

const task = (id: string, text: string, date: string, extra: Partial<Entry> = {}): Entry =>
  ({ id, text, date, type: 'task', status: 'open', important: false, tags: [], createdAt: date, ...extra }) as Entry

const TODAY = '2026-12-21'

describe('overdueRows', () => {
  it('folds the copies of one repeat into one row that keeps every id', () => {
    const rows = overdueRows([
      task('a', 'Take vitamins', '2026-12-18'),
      task('b', 'take vitamins ', '2026-12-19'),
      task('c', 'Take vitamins', '2026-12-20'),
      task('d', 'Renew registration', '2026-11-01'),
    ], TODAY, 'date')
    expect(rows).toHaveLength(2)
    const vit = rows.find((r) => r.key === 'take vitamins')!
    expect(vit.ids, 'oldest first, so the last id is the newest copy').toEqual(['a', 'b', 'c'])
    expect(vit.oldest).toBe('2026-12-18')
  })

  it('leaves out done, dropped, undated and today’s tasks', () => {
    const rows = overdueRows([
      task('a', 'Done', '2026-12-01', { status: 'done' }),
      task('b', 'Dropped', '2026-12-01', { status: 'dropped' }),
      task('c', 'Today', TODAY),
      task('d', 'Note', '2026-12-01', { type: 'note' }),
    ], TODAY, 'date')
    expect(rows).toEqual([])
  })

  it('a started task past its day is still overdue, the same as an open one', () => {
    const rows = overdueRows([task('a', 'Half-done report', '2026-12-10', { status: 'started' })], TODAY, 'date')
    expect(rows.map((r) => r.ids)).toEqual([['a']])
    expect(isOverdueTask(task('a', 'Half-done report', '2026-12-10', { status: 'started' }), TODAY)).toBe(true)
  })

  it('puts important rows first when asked, and keeps age order inside', () => {
    const rows = overdueRows([
      task('a', 'Old', '2026-11-01'),
      task('b', 'Starred', '2026-12-19', { important: true }),
    ], TODAY, 'priority')
    expect(rows.map((r) => r.text)).toEqual(['Starred', 'Old'])
  })
})

describe('groupByAge', () => {
  it('orders groups oldest first and drops the empty ones', () => {
    const rows = overdueRows([task('a', 'Recent', '2026-12-20'), task('b', 'Ancient', '2026-10-01')], TODAY, 'date')
    expect(groupByAge(rows, TODAY).map((g) => g.label)).toEqual(['Over a month old', '1 or 2 days old'])
  })
})
