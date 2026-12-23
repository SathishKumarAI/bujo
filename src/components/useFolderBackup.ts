import { useEffect, useState } from 'react'
import { useJournal } from '../store'
import { todayISO } from '../lib/date'
import { notify } from '../lib/notify'
import {
  FOLDER_LAST_KEY, allowFolder, chooseFolder, folderAllowed, folderCopyDue, folderSupported,
  forgetFolder, getFolder, saveToFolder, type DirHandle,
} from '../lib/backupFolder'

/**
 * The weekly folder copy's state and actions. Owns when it runs and what the
 * person is told; the file work is `lib/backupFolder.ts`.
 *
 * Runs on its own once per page load: the folder is set, 7 or more days have
 * passed and the browser still allows it. If the browser dropped the
 * permission, `needsAllow` is true and the UI shows a one-tap button (the
 * browser only re-asks on a tap). `supported` is false on Firefox and Safari
 * and the UI draws nothing.
 */
let autoTried = false

const readLast = () => { try { return localStorage.getItem(FOLDER_LAST_KEY) ?? undefined } catch { return undefined } }

export function useFolderBackup() {
  const { data, setSettings } = useJournal()
  const supported = folderSupported()
  const [folder, setFolder] = useState<DirHandle | null>(null)
  const [needsAllow, setNeedsAllow] = useState(false)

  async function run(h: DirHandle) {
    const today = todayISO()
    try {
      const r = await saveToFolder(h, data, today)
      if (r.status === 'saved') {
        try { localStorage.setItem(FOLDER_LAST_KEY, today) } catch { /* private mode: it asks again next visit */ }
        setSettings({ lastBackup: today })
        setNeedsAllow(false)
        notify.success('Copy saved and checked', `${r.name} is in ${r.folder}.`)
      } else if (r.status === 'needs-permission') {
        setNeedsAllow(true)
      } else {
        notify.error('Backup not saved', r.message)
      }
    } catch {
      notify.error('Backup not saved', 'The folder could not be written to. Choose it again in Settings.')
    }
  }

  useEffect(() => {
    if (!supported) return
    void (async () => {
      const h = await getFolder()
      if (!h) return
      setFolder(h)
      if (!folderCopyDue(readLast(), todayISO())) return
      if (!(await folderAllowed(h))) { setNeedsAllow(true); return }
      if (autoTried) return
      autoTried = true
      await run(h)
    })()
    // `run` reads the journal as it was when Today opened; autoTried stops a re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported])

  return {
    supported,
    folderName: folder?.name,
    needsAllow,
    /** Needs a tap: the picker is a user-gesture API. */
    async choose() {
      const h = await chooseFolder()
      if (!h) return
      setFolder(h)
      await run(h)
    },
    /** Needs a tap: the browser asks again for access it dropped. */
    async allow() {
      if (folder && (await allowFolder(folder))) await run(folder)
    },
    async saveNow() { if (folder) await run(folder) },
    async stop() {
      await forgetFolder()
      try { localStorage.removeItem(FOLDER_LAST_KEY) } catch { /* nothing stored */ }
      setFolder(null)
      setNeedsAllow(false)
    },
  }
}
