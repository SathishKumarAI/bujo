import type { JournalData } from './types'
import { mergePulled } from './cyclePrivacy'

// Collections keyed by a stable `id` — unioned by id on merge.
//
// MUST list every id-keyed array in `JournalData`. A collection missing here is
// NOT merged — it falls through to the winner's copy and the loser's items are
// silently dropped. `typingSessions`, `customGoals` and `mindsetFocus` were
// missing for exactly that reason; `conflict.test.ts` now derives the list from
// `emptyJournal()` so the next one added fails a test instead of losing data.
const ID_ARRAYS = [
  'entries', 'habits', 'workouts', 'fasts', 'routines', 'progressPhotos',
  'pickleball', 'friends', 'books', 'readLinks', 'pickleballEvents',
  'birthdays', 'challenges', 'devSessions', 'recurrences', 'collections',
  'typingSessions', 'customGoals', 'mindsetFocus',
] as const

// Collections keyed by a calendar field — unioned by that key on merge.
const KEYED_ARRAYS: [string, string][] = [
  ['metrics', 'date'], ['bodyMetrics', 'date'], ['gratitude', 'date'],
  ['memories', 'date'], ['monthly', 'ym'], ['cycle', 'date'],
]

/**
 * Plain `{ key: value }` maps — local-only keys are filled in on merge.
 *
 * **Hand-written, and that is the hazard.** `mindsetPractice` was missing from
 * this list for the whole life of the feature: `out = { ...winner }` kept the
 * winning device's days and dropped every day the other device had practised a
 * principle on. Silently, with no error, and with nothing on screen to notice —
 * the Mind page simply had fewer marks than you remembered.
 *
 * The array guard in `conflict.test.ts` could not see it: that test derives its
 * key list with `Array.isArray`, so a `Record<string, …>` collection is
 * invisible to it by construction. Its map-shaped twin now derives from the
 * demo seed and names any key missing from here.
 *
 * **When you add a `Record<string, …>` to `JournalData`, add it here.** The
 * test will tell you if you forget, but only for keys the demo seed writes.
 */
const MAPS = [
  'habitLog', 'habitValues', 'habitTimes', 'habitNotes', 'habitSkips',
  'challengeLog', 'challengeNotes',
  // Day -> principle ids. Added after the merge was found dropping it.
  'mindsetPractice',
] as const

type Dict = Record<string, unknown>

function unionById(winner: unknown, loser: unknown): unknown[] {
  const w = Array.isArray(winner) ? winner : []
  const l = Array.isArray(loser) ? loser : []
  const seen = new Set(w.map((x) => (x as Dict)?.id))
  // Winner first (its versions take precedence on id collision), then any
  // loser-only items the winning snapshot never knew about.
  return [...w, ...l.filter((x) => !seen.has((x as Dict)?.id))]
}

function unionByKey(winner: unknown, loser: unknown, key: string): unknown[] {
  const w = Array.isArray(winner) ? winner : []
  const l = Array.isArray(loser) ? loser : []
  const seen = new Set(w.map((x) => (x as Dict)?.[key]))
  return [...w, ...l.filter((x) => !seen.has((x as Dict)?.[key]))]
}

/** Union two arrays of primitives (program day keys, week numbers), order-stable. */
function unionScalars(winner: unknown, loser: unknown): unknown[] {
  const w = Array.isArray(winner) ? winner : []
  const l = Array.isArray(loser) ? loser : []
  const seen = new Set(w)
  return [...w, ...l.filter((x) => !seen.has(x))]
}

/**
 * Union a map whose VALUES are lists of scalars, key by key.
 *
 * `fillMap` below is a shallow merge: on a key collision the winner's value
 * replaces the loser's outright, which is correct for a note (one sentence,
 * last edit wins) and lossy for a dated log. `practiceLog` holds the days you
 * ticked a drill, so a collision is two devices that each recorded real days —
 * taking one side drops the other's practice silently, which is the same
 * failure the five union cases below this were written to stop.
 */
function unionListMap(winner: unknown, loser: unknown): Dict {
  const w = (winner && typeof winner === 'object' ? winner : {}) as Dict
  const l = (loser && typeof loser === 'object' ? loser : {}) as Dict
  const out: Dict = {}
  for (const k of new Set([...Object.keys(l), ...Object.keys(w)])) {
    const a = Array.isArray(w[k]) ? (w[k] as unknown[]) : []
    const b = Array.isArray(l[k]) ? (l[k] as unknown[]) : []
    out[k] = [...new Set([...b, ...a])].sort()
  }
  return out
}

function fillMap(winner: unknown, loser: unknown): Dict {
  const w = (winner && typeof winner === 'object' ? winner : {}) as Dict
  const l = (loser && typeof loser === 'object' ? loser : {}) as Dict
  const out: Dict = { ...l, ...w } // winner overrides on key collision; loser-only keys survive
  return out
}

/**
 * Merge a losing snapshot's *unique* items into the winning snapshot so a plain
 * last-write-wins adopt doesn't silently drop non-conflicting edits made on the
 * other (older) side. The winner's versions win on every collision; the loser
 * only contributes items/keys the winner never had.
 *
 * Tradeoff: a union resurrects an item the winner deleted while the loser still
 * held it (additions beat deletions). That's the accepted bias — losing a fresh
 * note is worse than re-seeing a deleted one.
 */
export function mergeJournals(winner: JournalData, loser: JournalData): JournalData {
  const w = winner as unknown as Dict
  const l = loser as unknown as Dict
  const out: Dict = { ...w }

  for (const k of ID_ARRAYS) out[k] = unionById(w[k], l[k])
  for (const [k, key] of KEYED_ARRAYS) out[k] = unionByKey(w[k], l[k], key)
  for (const k of MAPS) out[k] = fillMap(w[k], l[k])
  // A removed stamp is a dated log: union the days, never let one device's list win.
  if (w.stampsRemoved || l.stampsRemoved) out.stampsRemoved = unionListMap(w.stampsRemoved, l.stampsRemoved)

  // settings: winner wins every scalar, but five fields inside settings are
  // actually DATA LOGS, not preferences — a whole-object take from the winner
  // silently drops a DUPR rating, a finished program day, or the note saying
  // what you drilled, logged on the other device. Union those five; everything
  // else is last-write-wins as before.
  const ws = (w.settings ?? {}) as Dict
  const ls = (l.settings ?? {}) as Dict
  out.settings = {
    ...ls, ...ws,
    duprLog: unionByKey(ws.duprLog, ls.duprLog, 'date'),
    programDone: unionScalars(ws.programDone, ls.programDone),
    coachingWeeksDone: unionScalars(ws.coachingWeeksDone, ls.coachingWeeksDone),
    programActuals: fillMap(ws.programActuals, ls.programActuals),
    programDoneOn: fillMap(ws.programDoneOn, ls.programDoneOn),
    coachingWeekNotes: fillMap(ws.coachingWeekNotes, ls.coachingWeekNotes),
    practiceLog: unionListMap(ws.practiceLog, ls.practiceLog),
  }
  // Drop the keys we just synthesised if BOTH sides lacked them, so a merge
  // can't invent `duprLog: []` on a journal that never had one.
  for (const k of ['duprLog', 'programDone', 'coachingWeeksDone'] as const) {
    if (!(out.settings as Dict)[k]) continue
    if (((out.settings as Dict)[k] as unknown[]).length === 0 && ws[k] == null && ls[k] == null) {
      delete (out.settings as Dict)[k]
    }
  }
  for (const k of ['programActuals', 'programDoneOn', 'coachingWeekNotes', 'practiceLog'] as const) {
    if (ws[k] == null && ls[k] == null) delete (out.settings as Dict)[k]
  }

  // nofap: keep the winner's scalars (startedOn/best) but union the dated logs so
  // a relapse/urge logged on the other device isn't lost.
  const wn = (w.nofap ?? {}) as Dict
  const ln = (l.nofap ?? {}) as Dict
  out.nofap = {
    ...ln, ...wn,
    relapses: unionById(wn.relapses, ln.relapses),
    urgeLog: unionById(wn.urgeLog, ln.urgeLog),
    plans: unionById(wn.plans, ln.plans),
  }

  return out as unknown as JournalData
}

/**
 * Decide whether an incoming cloud snapshot should replace the local journal.
 *
 * Silent in the common case: the remote is newer (expected multi-device sync) or
 * neither side is stamped (legacy data). Prompts ONLY on a real conflict — this
 * device holds edits *newer* than the cloud copy, so blindly applying the remote
 * would clobber unsynced local work (the "last-write-wins" footgun).
 *
 * When it does adopt the remote, it returns a UNION (remote ∪ local-only items)
 * via {@link mergeJournals} so non-conflicting local edits aren't dropped.
 *
 * Returns the data to adopt, or `null` to keep the local journal untouched.
 * `ask` is injectable so the logic is unit-testable without a DOM, and so the
 * prompt can be the app's own dialog rather than a native `confirm()`.
 *
 * **The default answer is "keep local".** It applies only when a caller passes
 * no `ask` at all (tests, non-DOM). Keeping local stalls the adoption until the
 * next change; the other default would silently clobber unsynced work, and a
 * stall is recoverable where a clobber is not.
 */
export const CONFLICT_PROMPT = {
  title: 'This device has changes newer than the cloud copy',
  description:
    'Something edited here has not reached the cloud yet. Taking the cloud version replaces what is on this device — items that exist only here are kept, but edits to shared items are overwritten by the cloud’s.',
  confirmLabel: 'Use the cloud version',
  cancelLabel: 'Keep this device’s changes',
} as const

export async function resolveIncoming(
  local: JournalData,
  remoteRaw: JournalData,
  ask: () => boolean | Promise<boolean> = () => false,
): Promise<JournalData | null> {
  // THE OTHER HALF OF THE CYCLE BOUNDARY, and the one that is easy to miss.
  // Stripping cycle data on the way OUT means a device with sync off uploads
  // `cycle: []`. Without this, the next device to pull would read that empty
  // array as "the log was deleted" and erase its own. Withheld is not deleted.
  // Every AUTO pull path funnels through this function, so the guard belongs
  // here rather than at each of those call sites.
  //
  // That sentence used to say "every pull path", and it was false for four of
  // them (COD-265). The three explicit "Replace my data" buttons — cloud, gist,
  // self-host — plus Drive's restore called `replaceAll(migrate(remote))` raw,
  // and since every push strips the cycle log, the remote always arrives with
  // `cycle: []`. So Settings' **Pull** erased the log on every press. Those four
  // now call `mergePulled` directly: they are deliberate replaces, so they do
  // not want the union, but they still need "withheld is not deleted".
  // `egress.contract.test.ts` is what keeps this comment true.
  const remote = mergePulled(local, remoteRaw)
  const l = local.updatedAt
  const r = remote.updatedAt

  // ── The prompt is gone, and `ask` is now never called ────────────────────
  //
  // It fired whenever local was newer than the cloud copy — which is the
  // EXPECTED state after any offline edit, not a conflict. Edit on a plane,
  // land, reconnect, and a destructive-styled dialog asks whether to throw
  // away your own work. Worse, `onAuthChange` does not filter the event type,
  // so a routine token refresh could pop it mid-sentence.
  //
  // The deeper point is that it was asking permission for something that
  // cannot lose data, while BOTH of its answers could:
  //
  //   cancel  -> returned `null`, keeping local and discarding the remote
  //              entirely — so anything written on the other device was lost.
  //   confirm -> `mergeJournals(remote, local)`, which makes the OLDER side
  //              win every scalar, overwriting the newer edits it just asked
  //              you to protect.
  //
  // A union has no such edge. Whichever side is newer wins the scalars, and
  // every id-keyed item from the other side survives regardless — so there is
  // nothing to confirm and no way to answer wrongly. The only thing the prompt
  // ever added was a chance to pick the destructive branch.
  //
  // `ask` stays in the signature, unused, because four call sites pass it and
  // the parameter is where a genuinely unresolvable conflict would go if one
  // is ever found. It is not reachable today: `conflict.test.ts` asserts the
  // union preserves both sides for every collection shape.
  void ask

  // Newer side wins the scalars. `mergeJournals(winner, loser)` unions the
  // collections either way, so the loser's items are never dropped — this
  // choice only decides whose `updatedAt`, settings and counters stand.
  const localIsNewer = !!l && (!r || l > r)
  return localIsNewer ? mergeJournals(local, remote) : mergeJournals(remote, local)
}
