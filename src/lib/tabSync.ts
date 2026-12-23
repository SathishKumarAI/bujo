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
import { STORAGE_KEY, STORAGE_ENC_KEY, save, migrate, readEncryptedRaw, writeEncrypted, readRev, bumpRev } from './storage'
import { encryptString, decryptString } from './crypto'
import { merge3, type MergeConflict } from './merge3'
import { notify } from './notify'

async function readStored(passcode: string | null): Promise<JournalData | null> {
  try {
    const blob = readEncryptedRaw()
    if (blob) return passcode ? migrate(JSON.parse(await decryptString(blob, passcode))) : null
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? migrate(JSON.parse(raw)) : null
  } catch {
    return null // unreadable: keep what this tab has, never replace memory with nothing
  }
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
  const [tick, setTick] = useState(0)

  const pull = useCallback(async () => {
    const theirs = await readStored(passcodeRef.current)
    seenRev.current = readRev()
    if (!theirs || !base.current) return
    const b = base.current
    base.current = theirs
    lastJson.current = JSON.stringify(theirs)
    mergeIn((mine) => {
      const r = merge3(b, mine, theirs)
      pending.current = r.conflicts
      return r.value
    })
    setTick((n) => n + 1) // run the save effect even when the merge changed nothing here
  }, [passcodeRef, mergeIn])

  useEffect(() => {
    if (!unlocked) return
    base.current ??= data
    if (pending.current.length) {
      notify.info('Two tabs changed the same thing', 'Both versions are kept. Check the item and delete the one you do not want.')
      pending.current = []
    }
    if (readRev() > seenRev.current) { void pull(); return }
    const json = JSON.stringify(data)
    if (json === lastJson.current) return
    const done = () => { lastJson.current = json; base.current = data; seenRev.current = bumpRev() }
    const pc = passcodeRef.current
    if (pc) {
      encryptString(json, pc).then(writeEncrypted).then(done).catch((e) => console.error('bujo: encrypt failed', e))
    } else if (save(data)) done()
  }, [data, unlocked, tick, pull, passcodeRef])

  useEffect(() => {
    if (!unlocked) return
    const on = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key === STORAGE_ENC_KEY) void pull() }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [unlocked, pull])
}
