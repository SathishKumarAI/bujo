// The encrypted backup file (DATA-6): a standard `EncryptedBlob` (crypto.ts:
// PBKDF2 600k, AES-GCM, fresh salt and IV per file) plus a `format` marker so
// a person or a script can tell what the file is without a passcode.
//
// OWNS: telling the two kinds of backup apart, and sealing and opening the
// encrypted kind. DOES NOT OWN: building the JSON (`downloadBackup`) or
// replacing the journal (`useBackup`). The key is the journal passcode, never
// stored in or beside the file.
import { encryptString, decryptString, isEncryptedBlob, type EncryptedBlob } from './crypto'

export const ENCRYPTED_BACKUP_FORMAT = 'cadence-encrypted-backup'

/** Text of an encrypted backup file holding `json`. */
export async function sealBackup(json: string, passcode: string): Promise<string> {
  const blob = await encryptString(json, passcode)
  return JSON.stringify({ format: ENCRYPTED_BACKUP_FORMAT, ...blob })
}

/** The blob when `text` is an encrypted backup, else null (a plain backup, or not JSON). */
export function encryptedBackupOf(text: string): EncryptedBlob | null {
  try {
    const x = JSON.parse(text)
    return x?.format === ENCRYPTED_BACKUP_FORMAT && isEncryptedBlob(x) ? x : null
  } catch {
    return null
  }
}

/** The inner JSON. Throws on a wrong passcode (AES-GCM fails its tag check); changes nothing. */
export const openBackup = (blob: EncryptedBlob, passcode: string): Promise<string> => decryptString(blob, passcode)
