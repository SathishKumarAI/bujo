/**
 * CONNECTED DEVICES · fetched documents through the import planner.
 *
 * OWNS: parse, validate, plan, the "fetch on open" order, and the row's
 * status line after a fetch.
 * DOES NOT OWN: the network (`connect.ts`, which never sees the journal: the
 * split is what keeps `egress.contract.test.ts` meaningful), or the write
 * (the caller's `apply`, one `replaceAll`).
 */
import { validateRecords } from '../ingest/validate'
import { ofArray, plan, type ImportPlan } from '../ingest/plan'
import type { ImportRecord } from '../ingest/envelope'
import type { JournalData } from '../types'
import { HEALTH_PROVIDERS, providerById, type HealthProvider, type HealthProviderId } from './providers'
import { Reconnect, fetchDocs, finishReturn, isDue, loadConnection, patchConnection } from './connect'

export interface SyncResult { plan: ImportPlan; rejected: number; dropped: { reason: string; count: number }[] }

/** Records through validate and plan. Pure: the same rules every import obeys. */
export async function planRecords(p: HealthProvider, records: ImportRecord[] | unknown[], journal: JournalData, units: { weightUnit?: 'kg' | 'lb'; tempUnit?: 'F' | 'C' } = {}) {
  const v = validateRecords(records as unknown[])
  return { plan: await plan(ofArray(v.records), journal, { source: p.id, ...units }), rejected: v.rejected.length }
}

const inFlight = new Map<string, Promise<SyncResult | null>>()

/**
 * Fetch, plan and hand the plan to `apply`. Never throws: every failure
 * becomes the row's quiet `status` line. `journal` is read AFTER the network,
 * so a value typed while the fetch was out is in the plan's base.
 *
 * `apply` receives only plans that change something. A conflict (a value you
 * typed) is never in `plan.next`: the planner keeps yours, the row counts it.
 */
export function syncProvider(
  id: HealthProviderId,
  journal: () => JournalData,
  apply: (r: SyncResult) => void,
  today: string,
): Promise<SyncResult | null> {
  const running = inFlight.get(id)
  if (running) return running // StrictMode and a tap on Fetch now must not double-fetch
  const job = (async () => {
    const p = providerById(id)
    const c = loadConnection(id)
    if (!p || !c) return null
    try {
      const parsed = p.toRecords(await fetchDocs(p, c, today))
      const j = journal()
      const { plan: pl, rejected } = await planRecords(p, parsed.records, j, {
        weightUnit: j.settings.weightUnit === 'lb' ? 'lb' : 'kg',
        tempUnit: j.settings.tempUnit === 'C' ? 'C' : 'F',
      })
      const result = { plan: pl, rejected, dropped: parsed.dropped }
      const changed = pl.counts.added + pl.counts.updated
      if (changed > 0) apply(result)
      const days = parsed.records.map((r) => r.date).sort()
      const lastDay = days.length ? days[days.length - 1] : c.lastDay
      const kept = pl.counts.conflicts
      patchConnection(id, {
        lastFetchAt: Date.now(),
        lastTryAt: Date.now(),
        lastDay: lastDay && lastDay > today ? today : lastDay,
        status: [
          changed ? `${changed} value${changed === 1 ? '' : 's'} added or updated` : 'Nothing new',
          kept ? `${kept} kept yours` : '',
          rejected ? `${rejected} skipped` : '',
        ].filter(Boolean).join(' · '),
      })
      return result
    } catch (e) {
      if (e instanceof Reconnect) patchConnection(id, { reconnect: true, status: p.reconnectHint ?? `${p.label} sign-in expired: connect again` })
      else patchConnection(id, { lastTryAt: Date.now(), status: `Could not reach ${p.label}; will try again later` })
      return null
    } finally {
      inFlight.delete(id)
    }
  })()
  inFlight.set(id, job)
  return job
}

/**
 * What opening the app does, after the first render: finish a waiting OAuth
 * return, then fetch every connected provider that is due. One provider's
 * failure never stops the next. `onError` gets only the connect failure,
 * which the person just caused; fetch failures stay on the Settings row.
 */
export async function autoFetch(
  journal: () => JournalData,
  apply: (r: SyncResult, p: HealthProvider) => void,
  onError: (message: string) => void,
  today: string,
) {
  let justConnected: HealthProviderId | null = null
  try { justConnected = await finishReturn() } catch (e) { onError(e instanceof Error ? e.message : String(e)) }
  for (const p of HEALTH_PROVIDERS) {
    if (p.id === justConnected || isDue(loadConnection(p.id))) await syncProvider(p.id, journal, (r) => apply(r, p), today)
  }
}
