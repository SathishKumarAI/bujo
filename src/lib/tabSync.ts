/**
 * Keeps this tab's journal and the stored journal in step with other open tabs.
 *
 * Owns: persisting the journal, the revision check, the `storage` listener.
 * Does not own: the merge rule (`merge3.ts`) or the reducer (`store.tsx`).
 *
 * Each tab keeps `base`: the journal as it last stood in storage. When another
 * tab writes, this tab merges (base, mine, theirs) instead of overwriting.
 * All state is per provider (refs), so two providers in one page act as two tabs.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { JournalData } from './types'
import { STORAGE_KEY, STORAGE_ENC_KEY, save, migrate, readEncryptedRaw, writeEncrypted, hasEncrypted, readRev, bumpRev } from './storage'
import { encryptString, decryptString } from './crypto'
import { merge3, type MergeConflict } from './merge3'
import { notify } from './notify'
import { WIPE_KEY, WIPE_EVENT } from './wipe'

/** Replaceable so tests can watch the reload. */
export const wipeHooks = { reload: () => window.location.reload() }

/** `locked`: a sealed journal is stored and this tab's passcode does not open it. */
async function readStored(passcode: string | null): Promise<{ data: JournalData | null; locked: boolean }> {
  const blob = readEncryptedRaw()
  if (blob && passcode) {
    let json: string
    try { json = await decryptString(blob, passcode) } catch { return { data: null, locked: true } }
    try { return { data: migrate(JSON.parse(json)), locked: false } } catch { return { data: null, locked: false } }
  }
  try {
    if (blob) return { data: null, locked: false }
    const raw = localStorage.getItem(STORAGE_KEY)
    return { data: raw ? migrate(JSON.parse(raw)) : null, locked: false }
  } catch {
    return { data: null, locked: false } // unreadable: keep what this tab has, never replace memory with nothing
  }
}

/** Sealed writes and pulls still running in any provider. Tests await this before reading storage. */
const allSeals = new Set<Promise<void>>()
export const sealsIdle = async () => { while (allSeals.size) await Promise.all([...allSeals]) }

const noun = (cs: MergeConflict[]) => (cs.some((c) => c.path.startsWith('.entries')) ? 'task or note' : 'item')
function conflictTitle(cs: MergeConflict[]): string {
  if (cs.some((c) => c.kind === 'copy')) return `Two tabs changed the same ${noun(cs)}`
  if (cs.some((c) => c.kind === 'revived')) return `One tab deleted a ${noun(cs)} that another tab changed`
  return 'Two tabs changed the same setting'
}
function conflictHelp(cs: MergeConflict[]): string {
  if (cs.some((c) => c.kind === 'copy')) return 'Both are kept. Delete the one you do not want.'
  if (cs.some((c) => c.kind === 'revived')) return 'It was kept, with the change. Delete it again if you still want it gone.'
  return 'This tab’s value was kept.'
}

export function useTabSync(
  data: JournalData,
  unlocked: boolean,
  passcodeRef: MutableRefObject<string | null>,
  mergeIn: (fn: (mine: JournalData) => JournalData) => void,
) {
  const base = useRef<JournalData | null>(null)
  const seenRev = useRef(readRev())
  const lastJson = useRef('')
  const pending = useRef<MergeConflict[]>([])
  const warnedSealed = useRef(false)
  const sealing = useRef<Promise<void>>(Promise.resolve())
  const alive = useRef(true)
  // Set once an erase is heard. From then on this tab writes nothing (COD-712).
  const wiped = useRef(false)
  const queued = useRef('') // journal of the newest sealed write handed to the queue
  const inFlight = useRef(0)
  // Another tab wrote the sealed journal. A `storage` event never reaches the
  // tab that wrote, so the tab changing the passcode cannot freeze itself.
  const foreignSeal = useRef(false)
  // An unmounted provider must not finish a slow encrypt and write over what a newer one stored.
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const [tick, setTick] = useState(0)

  const pull = useCallback(() => {
    const run = async () => {
      if (wiped.current || !alive.current) return
      // Read again while storage moves under the read (often our own write):
      // a stale read merged in would only cause a second, identical write.
      let rev0 = readRev()
      let read = await readStored(passcodeRef.current)
      for (let n = 0; n < 5 && readRev() !== rev0 && !wiped.current && alive.current; n++) {
        rev0 = readRev()
        read = await readStored(passcodeRef.current)
      }
      // Erased, or unmounted, while reading: merge nothing back, set no state.
      if (wiped.current || !alive.current) return
      if (read.locked && foreignSeal.current) {
        // Another tab changed the passcode. A write from here would seal the
        // journal under the old one while the data key opens only with the
        // new one: photos and tokens would not open after a reload.
        wiped.current = true
        notify.error('Another tab changed the passcode', 'Reload this tab and enter the new passcode. Changes made here are not saved until you do.')
        return
      }
      if (!read.locked) foreignSeal.current = false
      const theirs = read.data
      seenRev.current = rev0
      if (!theirs || !base.current) { setTick((n) => n + 1); return }
      const b = base.current
      base.current = theirs
      lastJson.current = JSON.stringify(theirs)
      if (!inFlight.current) queued.current = lastJson.current
      mergeIn((mine) => {
        const r = merge3(b, mine, theirs)
        pending.current = r.conflicts
        return r.value
      })
      setTick((n) => n + 1) // run the save effect even when the merge changed nothing here
    }
    const p = run()
    allSeals.add(p)
    void p.finally(() => allSeals.delete(p))
    return p
  }, [passcodeRef, mergeIn])

  // The one write path: the effect below and `setPasscode` both come through
  // here, so base and the revision are updated no matter who wrote.
  const persist = useCallback((d: JournalData, force = false) => {
    if (wiped.current) return
    const json = JSON.stringify(d)
    if (!force && (json === lastJson.current || json === queued.current)) return
    const done = () => { lastJson.current = json; base.current = d; seenRev.current = bumpRev() }
    const pc = passcodeRef.current
    if (pc) {
      // One at a time, in order: key derivation time varies, and an older
      // journal finishing after a newer one would overwrite it in storage.
      queued.current = json
      inFlight.current++
      sealing.current = sealing.current
        .then(() => encryptString(json, pc))
        .then((blob) => {
          // Encrypting takes time, and another tab may have written meanwhile.
          // Writing now would put this older journal over the newer one, so
          // merge first; the save effect runs again after the pull.
          if (!alive.current || wiped.current) return
          if (readRev() > seenRev.current) { void pull(); return }
          writeEncrypted(blob)
          done()
        })
        .catch((e) => console.error('bujo: encrypt failed', e))
        .finally(() => { inFlight.current-- })
      const job = sealing.current
      allSeals.add(job)
      void job.finally(() => allSeals.delete(job))
    } else if (hasEncrypted()) {
      // Another tab turned on a passcode. A plaintext write here would sit
      // beside the sealed copy and be ignored at the next start: silent loss.
      if (!warnedSealed.current) {
        warnedSealed.current = true
        notify.error('Another tab turned on a passcode', 'Reload this tab and enter it. Changes made here are not saved until you do.')
      }
    } else if (save(d)) done()
  }, [passcodeRef, pull])

  useEffect(() => {
    if (!unlocked) return
    base.current ??= data
    if (pending.current.length) {
      notify.info(conflictTitle(pending.current), conflictHelp(pending.current))
      pending.current = []
    }
    if (readRev() > seenRev.current) { void pull(); return }
    persist(data)
  }, [data, unlocked, tick, pull, persist])

  useEffect(() => {
    if (!unlocked) return
    const on = (e: StorageEvent) => {
      // Only the marker's arrival counts. A removed journal key is a passcode change.
      if (e.key === WIPE_KEY && e.newValue !== null) { wiped.current = true; setTimeout(wipeHooks.reload, 0); return }
      if (e.key === STORAGE_ENC_KEY && e.newValue !== null) foreignSeal.current = true
      if (e.key === STORAGE_KEY || e.key === STORAGE_ENC_KEY) void pull()
    }
    const own = () => { wiped.current = true } // this tab is the eraser: freeze, its caller reloads
    window.addEventListener('storage', on)
    window.addEventListener(WIPE_EVENT, own)
    return () => { window.removeEventListener('storage', on); window.removeEventListener(WIPE_EVENT, own) }
  }, [unlocked, pull])
  return persist
}
