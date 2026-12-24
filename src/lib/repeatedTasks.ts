import { dayDiff } from './date'
import { isOpenStatus } from './bullets'
import type { Entry } from './types'

/**
 * ONE TASK WRITTEN ON FOUR DAYS · find the copies, and fold them into one.
 *
 * OWNS: what counts as a repeated task, and the fold that keeps the newest
 * copy open and marks the others as moved.
 * DOES NOT OWN: the offer (`components/plan/TidyRepeatsOffer.tsx`) or the
 * move itself (`migrateIn` in `store.tsx`).
 *
 * Task 10: "Get camp new food" was open on four days. A move is a migration:
 * the old copy is marked moved (`migrated`) and threaded to the first one by
 * `originId`, which is how every move already keeps its history and how
 * Plan's "Moved 3 times" counts. The fold writes exactly that shape, so a
 * tidied pile reads the same as one that was moved day by day. Nothing is
 * deleted.
 *
 * A repeat is: a task, open, not in a collection, not made by a repeat rule
 * (a daily rule makes a copy a day on purpose), the same text, on days at
 * most one day apart.
 */

const key = (e: Entry) => e.text.trim().toLowerCase()

/** Groups of copies, each oldest first, with at least two copies. */
export function repeatedTasks(entries: Entry[]): Entry[][] {
  const byText = new Map<string, Entry[]>()
  for (const e of entries) {
    if (e.type !== 'task' || !isOpenStatus(e.status) || e.collection || e.recurringId || !e.date) continue
    const list = byText.get(key(e))
    if (list) list.push(e)
    else byText.set(key(e), [e])
  }
  const out: Entry[][] = []
  for (const list of byText.values()) {
    list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    let run: Entry[] = []
    for (const e of list) {
      if (run.length && dayDiff(run[run.length - 1].date, e.date) > 1) {
        if (run.length > 1) out.push(run)
        run = []
      }
      run.push(e)
    }
    if (run.length > 1) out.push(run)
  }
  return out
}

/** Keep the newest copy of each group open; mark the others moved, threaded to the first. */
export function foldRepeats(entries: Entry[], groups: Entry[][]): Entry[] {
  const patch = new Map<string, Partial<Entry>>()
  for (const g of groups) {
    const root = g[0].originId ?? g[0].id
    g.forEach((e, i) => {
      const originId = e.id === root ? undefined : root
      patch.set(e.id, i === g.length - 1 ? (originId ? { originId } : {}) : { status: 'migrated', ...(originId ? { originId } : {}) })
    })
  }
  return entries.map((e) => (patch.has(e.id) ? { ...e, ...patch.get(e.id) } : e))
}

/** The `settings.declinedOffers` key: made once, whether accepted or not. */
export const TIDY_REPEATS_OFFER = 'tidy:repeats'
