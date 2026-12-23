import type { JournalData } from './types'
import { dayDiff } from './date'
import { backupText, verifyCopy } from './backupVerify'

/**
 * A WEEKLY BACKUP COPY IN A FOLDER THE PERSON CHOSE.
 *
 * Owns the folder handle (IndexedDB database `bujo-backup-folder`, deleted by
 * `wipe.ts`), the weekly rule and the write-then-read-back. Does not own the
 * UI (`components/useFolderBackup.ts`) or the file text (`backupVerify.ts`).
 *
 * Only where the browser has `showDirectoryPicker` (Chrome, Edge). Firefox and
 * Safari get `folderSupported() === false` and show nothing.
 *
 * The handle lives in IndexedDB because localStorage cannot hold one. It is
 * per device and is never part of the journal, a backup file or a sync.
 * `queryPermission` works any time; `requestPermission` needs a tap, so a lost
 * permission becomes `needs-permission` and the UI shows a button.
 *
 * Separate from `fscloud.ts`: that is the sync folder and holds the live
 * journal. This one only receives dated copies and is never read back in.
 */
export type DirHandle = FileSystemDirectoryHandle & {
  queryPermission?: (o: { mode: string }) => Promise<PermissionState>
  requestPermission?: (o: { mode: string }) => Promise<PermissionState>
}

export type FolderResult =
  | { status: 'saved'; name: string; folder: string }
  | { status: 'needs-permission' }
  | { status: 'damaged'; message: string }

export const FOLDER_EVERY_DAYS = 7
const DB = 'bujo-backup-folder'
const STORE = 'h'
const KEY = 'dir'
/** Per device (`bujo.ui.` prefix): the day of the last folder copy. */
export const FOLDER_LAST_KEY = 'bujo.ui.backup.folderLast'

export const folderSupported = () =>
  typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'

export const folderCopyName = (today: string) => `cadence-backup-${today}.json`

export const folderCopyDue = (last: string | undefined, today: string) =>
  !last || dayDiff(last.slice(0, 10), today) >= FOLDER_EVERY_DAYS

// ── Handle storage ───────────────────────────────────────────────────────────
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function put(value: DirHandle | null): Promise<void> {
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    if (value) tx.objectStore(STORE).put(value, KEY)
    else tx.objectStore(STORE).delete(KEY)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => reject(tx.error)
  })
}

export async function getFolder(): Promise<DirHandle | null> {
  if (!folderSupported() || typeof indexedDB === 'undefined') return null
  try {
    const db = await open()
    return await new Promise((resolve) => {
      const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      r.onsuccess = () => { db.close(); resolve((r.result as DirHandle) ?? null) }
      r.onerror = () => { db.close(); resolve(null) }
    })
  } catch { return null }
}

/** Ask the person for a folder. Needs a tap. Returns its name, or null if they cancelled. */
export async function chooseFolder(): Promise<DirHandle | null> {
  const pick = (window as unknown as { showDirectoryPicker: (o: object) => Promise<DirHandle> }).showDirectoryPicker
  try {
    const h = await pick({ id: 'cadence-backups', mode: 'readwrite' })
    if ((await h.requestPermission?.({ mode: 'readwrite' })) === 'denied') return null
    await put(h)
    return h
  } catch { return null } // AbortError: they closed the picker
}

export const forgetFolder = () => put(null)

/** Needs a tap. True when the folder may be written now. */
export async function allowFolder(h: DirHandle): Promise<boolean> {
  return (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted'
}

export const folderAllowed = async (h: DirHandle) => (await h.queryPermission?.({ mode: 'readwrite' })) === 'granted'

/**
 * Write today's copy, read it back from the folder and check it. A damaged
 * copy is reported, never counted: the caller moves nothing on `damaged`.
 */
export async function saveToFolder(h: DirHandle, data: JournalData, today: string): Promise<FolderResult> {
  if (!(await folderAllowed(h))) return { status: 'needs-permission' }
  const text = await backupText(data)
  const name = folderCopyName(today)
  const file = await h.getFileHandle(name, { create: true })
  const out = await file.createWritable()
  await out.write(text)
  await out.close()
  const back = await (await file.getFile()).text()
  const check = verifyCopy(back, data)
  return check.ok ? { status: 'saved', name, folder: h.name } : { status: 'damaged', message: check.message }
}
