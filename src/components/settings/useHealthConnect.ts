import { useCallback, useEffect, useRef } from 'react'
import { useJournal } from '../../store'
import { notify } from '../../lib/notify'
import { todayISO } from '../../lib/date'
import { hasHealthWork } from '../../lib/import/healthReturn'
import type { SyncResult } from '../../lib/import/sync'
import type { HealthProvider, HealthProviderId } from '../../lib/import/providers'

/**
 * CONNECTED DEVICES, the React half: one apply for every provider, and the
 * fetch on open.
 *
 * OWNS: the single write (`replaceAll(plan.next, { stamp: true })`, one undo
 * step, an Undo toast) and when the fetch runs.
 * DOES NOT OWN: OAuth, fetching or planning (`lib/import/connect.ts`, `sync.ts`, loaded
 * on demand so a person with nothing connected never downloads it), or rows
 * (`HealthConnectCard.tsx`).
 */
function useHealthApply() {
  const { data, replaceAll, undo } = useJournal()
  // Read at apply time, after the network: a value typed meanwhile is in the base.
  const dataRef = useRef(data)
  useEffect(() => { dataRef.current = data }, [data])
  const journal = useCallback(() => dataRef.current, [])
  const apply = useCallback((r: SyncResult, p: HealthProvider) => {
    const n = r.plan.counts.added + r.plan.counts.updated
    replaceAll(r.plan.next, { stamp: true })
    notify.undo(`${p.label}: ${n} value${n === 1 ? '' : 's'} added or updated`, undo)
  }, [replaceAll, undo])
  return { journal, apply }
}

/** Mounted once in `App`. Waits for the first paint, then never blocks anything. */
export function useHealthAutoFetch() {
  const { journal, apply } = useHealthApply()
  // Held in a ref so a store that hands out new callbacks each render cannot
  // keep resetting the timer: this runs once per app open.
  const applyRef = useRef(apply)
  useEffect(() => { applyRef.current = apply }, [apply])
  useEffect(() => {
    if (!hasHealthWork()) return
    const t = setTimeout(() => {
      void import('../../lib/import/sync')
        .then((m) => m.autoFetch(journal, (r, p) => applyRef.current(r, p), (msg) => notify.error(msg), todayISO()))
        .catch(() => { /* a failed chunk load: the next open tries again */ })
    }, 1500)
    return () => clearTimeout(t)
  }, [journal])
}

/** The Settings row's Fetch now. Same path as the fetch on open. */
export function useFetchNow() {
  const { journal, apply } = useHealthApply()
  return useCallback(async (p: HealthProvider) => {
    const m = await import('../../lib/import/sync')
    await m.syncProvider(p.id as HealthProviderId, journal, (r) => apply(r, p), todayISO())
  }, [journal, apply])
}
