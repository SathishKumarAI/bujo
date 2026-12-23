import { describe, expect, it } from 'vitest'
import { generateDemoData } from './demo'
import { folderCopyDue, folderCopyName, saveToFolder, type DirHandle } from './backupFolder'
import { DAMAGED_COPY } from './backupVerify'

/** A fake folder: files in a Map, permission set by the test. */
function fakeDir(opts: { permission?: PermissionState; corrupt?: boolean } = {}) {
  const files = new Map<string, string>()
  const dir = {
    name: 'Backups',
    queryPermission: async () => opts.permission ?? 'granted',
    requestPermission: async () => opts.permission ?? 'granted',
    getFileHandle: async (name: string) => ({
      createWritable: async () => {
        let buf = ''
        return {
          write: async (t: string) => { buf += t },
          close: async () => { files.set(name, opts.corrupt ? buf.slice(0, 40) : buf) },
        }
      },
      getFile: async () => ({ text: async () => files.get(name) ?? '' }),
    }),
  } as unknown as DirHandle
  return { dir, files }
}

describe('folder copy', () => {
  const data = generateDemoData()

  it('is due when never saved, and after 7 days: 6 waits, 7 saves', () => {
    expect(folderCopyDue(undefined, '2026-12-22')).toBe(true)
    expect(folderCopyDue('2026-12-16', '2026-12-22')).toBe(false)
    expect(folderCopyDue('2026-12-15', '2026-12-22')).toBe(true)
  })

  it('writes a dated file, reads it back and reports it checked', async () => {
    const { dir, files } = fakeDir()
    const r = await saveToFolder(dir, data, '2026-12-22')
    expect(r).toEqual({ status: 'saved', name: 'cadence-backup-2026-12-22.json', folder: 'Backups' })
    expect(folderCopyName('2026-12-22')).toBe('cadence-backup-2026-12-22.json')
    expect(files.get('cadence-backup-2026-12-22.json')).toContain('"entries"')
  })

  it('asks for permission instead of failing silently when it was lost', async () => {
    const { dir, files } = fakeDir({ permission: 'prompt' })
    expect(await saveToFolder(dir, data, '2026-12-22')).toEqual({ status: 'needs-permission' })
    expect(files.size).toBe(0)
  })

  it('reports a damaged copy as damaged', async () => {
    const { dir } = fakeDir({ corrupt: true })
    expect(await saveToFolder(dir, data, '2026-12-22')).toEqual({ status: 'damaged', message: DAMAGED_COPY })
  })
})
