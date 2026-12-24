import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyJournal, exportJSON } from '../../lib/storage'
import { sealBackup } from '../../lib/backupFile'

// DATA-6 restore: which kind a file is, when the passcode is asked, and that a
// wrong one changes nothing. `useJournal` is mocked: only `replaceAll` matters.
const replaceAll = vi.fn()
const journal = { ...emptyJournal(), entries: [{ id: 'e1', date: '2026-12-23', type: 'note', text: 'RESTORED' }] }
vi.mock('../../store', () => ({
  useJournal: () => ({ data: emptyJournal(), setSettings: vi.fn(), replaceAll, setMetric: vi.fn(), sealBackupText: null }),
}))
vi.mock('../ConfirmDialog', () => ({ useConfirm: () => async () => true }))

import { useBackup } from './useBackup'

const pick = (text: string) => {
  const file = new File([text], 'b.json', { type: 'application/json' })
  return { target: { files: [file], value: '' } } as unknown as React.ChangeEvent<HTMLInputElement>
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 50)) })

beforeEach(() => replaceAll.mockClear())

describe('restoring a backup', () => {
  it('a plain backup restores without asking for a passcode', async () => {
    const { result } = renderHook(() => useBackup())
    act(() => result.current.onImport(pick(exportJSON(journal as never))))
    await settle()
    expect(result.current.locked).toBeNull()
    expect(replaceAll).toHaveBeenCalledTimes(1)
  })

  it('an encrypted backup asks for the passcode; a wrong one says so and changes nothing; the right one restores', async () => {
    const { result } = renderHook(() => useBackup())
    const file = await sealBackup(exportJSON(journal as never), 'pass-1234')
    act(() => result.current.onImport(pick(file)))
    await settle()
    expect(result.current.locked).not.toBeNull()
    expect(replaceAll).not.toHaveBeenCalled()

    await act(() => result.current.openLocked('wrong'))
    expect(result.current.lockedErr).toMatch(/Wrong passcode/)
    expect(replaceAll).not.toHaveBeenCalled()
    expect(result.current.locked).not.toBeNull() // still waiting, nothing lost

    await act(() => result.current.openLocked('pass-1234'))
    expect(replaceAll).toHaveBeenCalledTimes(1)
    expect(replaceAll.mock.calls[0][0].entries[0].text).toBe('RESTORED')
  })
})
