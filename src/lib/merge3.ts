/**
 * Three-way merge of the journal, for two open tabs.
 *
 * Owns: the merge rule. Does not own: when to merge (`tabSync.ts`) or the
 * cloud merge (`conflict.ts`, which is a UNION and so brings back removals).
 *
 * Inputs: `base` is the journal this tab last saw in storage, `mine` is this
 * tab's memory, `theirs` is what the other tab stored. The rule, for any value:
 *
 *   same on both sides      -> keep it
 *   only one side changed   -> take the side that changed (a removal is a change)
 *   both changed, objects   -> merge key by key
 *   both changed, id lists  -> merge item by item (key is `id`, `date` or `ym`)
 *   both changed, plain lists (habit ids in a day) -> a value stays if both sides
 *                              still have it, or if a side added it
 *   both changed, one value -> this tab wins, and the other value is reported
 *
 * A removal beats nothing: removed on one side and edited on the other keeps
 * the edited item and reports it. An item edited differently on both sides
 * keeps this tab's version AND the other tab's version as a copy (`<id>~theirs`).
 * Pure: no storage, no clock.
 */
import type { JournalData } from './types'

type Dict = Record<string, unknown>
export interface MergeConflict {
  path: string
  mine: unknown
  theirs: unknown
  /**
   * What the person sees. `copy`: the other tab's version is a second item
   * (`<id>~theirs`). `revived`: one tab removed it, the other edited it, so it
   * stays. `overwritten`: no second item is possible (a setting, a day's
   * value), this tab's value stands and the other value is gone.
   */
  kind: 'copy' | 'revived' | 'overwritten'
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const isObj = (v: unknown): v is Dict => !!v && typeof v === 'object' && !Array.isArray(v)
const KEYS = ['id', 'date', 'ym'] as const

function keyOf(...lists: unknown[][]): string | null {
  const all = lists.flat()
  if (!all.length) return null
  return KEYS.find((k) => all.every((x) => isObj(x) && typeof x[k] === 'string')) ?? null
}

function mergeScalars(b: unknown[], m: unknown[], t: unknown[]): unknown[] {
  const [sb, sm, st] = [new Set(b), new Set(m), new Set(t)]
  const keep = (x: unknown) => (sm.has(x) && st.has(x)) || (sm.has(x) !== st.has(x) && !sb.has(x))
  return [...m.filter(keep), ...t.filter((x) => !sm.has(x) && keep(x))]
}

function mergeItems(b: unknown[], m: unknown[], t: unknown[], key: string, path: string, cs: MergeConflict[]): unknown[] {
  const by = (l: unknown[]) => new Map(l.map((x) => [(x as Dict)[key] as string, x]))
  const [bm, mm, tm] = [by(b), by(m), by(t)]
  const out: unknown[] = []
  const extra: unknown[] = []
  for (const id of new Set([...mm.keys(), ...tm.keys()])) {
    const [bi, mi, ti] = [bm.get(id), mm.get(id), tm.get(id)]
    const at = `${path}[${id}]`
    if (mi && ti) {
      const sub: MergeConflict[] = []
      out.push(m3(bi, mi, ti, at, sub))
      if (sub.length) {
        cs.push(...sub.map((c) => (key === 'id' ? { ...c, kind: 'copy' as const } : c)))
        // Keep both: the other tab's version stays beside this one.
        if (key === 'id') extra.push({ ...(ti as Dict), id: `${id}~theirs` })
      }
    } else if (mi) {
      if (bi === undefined) out.push(mi) // added here
      else if (!same(bi, mi)) { out.push(mi); cs.push({ path: at, mine: mi, theirs: undefined, kind: 'revived' }) } // edited here, removed there
    } else if (ti) {
      if (bi === undefined) out.push(ti) // added there
      else if (!same(bi, ti)) { out.push(ti); cs.push({ path: at, mine: undefined, theirs: ti, kind: 'revived' }) } // removed here, edited there
    }
  }
  return [...out, ...extra]
}

function m3(b: unknown, m: unknown, t: unknown, path: string, cs: MergeConflict[]): unknown {
  if (same(m, t)) return m
  if (same(b, m)) return t
  if (same(b, t)) return m
  if (isObj(m) && isObj(t)) {
    const bb = isObj(b) ? b : {}
    const out: Dict = {}
    for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
      const v = k === 'updatedAt' ? [m[k], t[k]].sort().pop() : m3(bb[k], m[k], t[k], `${path}.${k}`, cs)
      if (v !== undefined) out[k] = v
    }
    return out
  }
  if (Array.isArray(m) && Array.isArray(t)) {
    const bl = Array.isArray(b) ? b : []
    const key = keyOf(bl, m, t)
    if (key) return mergeItems(bl, m, t, key, path, cs)
    if ([...bl, ...m, ...t].every((x) => x === null || typeof x !== 'object')) return mergeScalars(bl, m, t)
  }
  // One value changed both ways. Never drop a value in favour of "nothing".
  if (m === undefined) return t
  if (t === undefined) return m
  cs.push({ path, mine: m, theirs: t, kind: 'overwritten' })
  return m
}

export function merge3(base: JournalData, mine: JournalData, theirs: JournalData): { value: JournalData; conflicts: MergeConflict[] } {
  const conflicts: MergeConflict[] = []
  const value = m3(base, mine, theirs, '', conflicts) as JournalData
  return { value, conflicts }
}
