import type { JournalData } from './types'
import { exportJSON, importJSON } from './storage'
import { stripSyncSecrets, dataSummary } from './csv'
import { inlineImages } from './imageStore'

/**
 * THE TEXT OF A BACKUP, AND THE CHECK THAT IT READS BACK.
 *
 * Owns building the backup string and verifying a copy of it. Does not own
 * saving: `settings/download.ts` (browser download) and `backupFolder.ts`
 * (a chosen folder) both call these.
 *
 * The check parses the text with `importJSON`, the parse the restore uses,
 * and compares the record count with the journal it came from. It never
 * imports anything into the journal.
 */
export const DAMAGED_COPY = 'This copy could not be read back. Try saving again.'

export type CopyCheck = { ok: true; records: number } | { ok: false; message: string }

/** Photos inlined and sync secrets removed, so the file is safe to move. */
export async function backupText(data: JournalData): Promise<string> {
  return exportJSON(stripSyncSecrets(await inlineImages(data)))
}

export function verifyCopy(text: string, source: JournalData): CopyCheck {
  try {
    const records = dataSummary(importJSON(text)).totalRecords
    if (records === dataSummary(source).totalRecords) return { ok: true, records }
  } catch { /* not JSON, or cut short: fall through */ }
  return { ok: false, message: DAMAGED_COPY }
}
