import { describe, expect, it } from 'vitest'
import { encryptedBackupOf, openBackup, sealBackup } from './backupFile'
import { emptyJournal, exportJSON, importJSON } from './storage'

describe('DATA-6 encrypted backup', () => {
  const json = exportJSON({ ...emptyJournal(), entries: [{ id: 'e1', date: '2026-12-23', type: 'note', text: 'PRIVATE-NOTE' } as never] })

  it('the file holds no readable journal text, and opens with the passcode', async () => {
    const file = await sealBackup(json, 'pass-1234')
    expect(file).not.toContain('PRIVATE-NOTE')
    const blob = encryptedBackupOf(file)!
    expect(blob).not.toBeNull()
    expect(await openBackup(blob, 'pass-1234')).toBe(json)
  })

  it('a wrong passcode throws', async () => {
    const blob = encryptedBackupOf(await sealBackup(json, 'pass-1234'))!
    await expect(openBackup(blob, 'nope')).rejects.toBeTruthy()
  })

  it('a plain backup is not detected as encrypted and still restores', () => {
    expect(encryptedBackupOf(json)).toBeNull()
    expect(encryptedBackupOf('not json')).toBeNull()
    expect(importJSON(json).entries[0].text).toBe('PRIVATE-NOTE')
  })

  it('importJSON refuses an encrypted file instead of making an empty journal', () => {
    const f = JSON.stringify({ format: 'cadence-encrypted-backup', v: 2, salt: 'a', iv: 'b', data: 'c' })
    expect(() => importJSON(f)).toThrow(/encrypted/)
  })

  it('two files of the same journal use different IV and salt', async () => {
    const a = encryptedBackupOf(await sealBackup(json, 'p'))!
    const b = encryptedBackupOf(await sealBackup(json, 'p'))!
    expect(a.iv).not.toBe(b.iv)
    expect(a.salt).not.toBe(b.salt)
  })
})
