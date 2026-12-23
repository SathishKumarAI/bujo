import { describe, expect, it } from 'vitest'
import { generateDemoData } from './demo'
import { backupText, DAMAGED_COPY, verifyCopy } from './backupVerify'

/** A copy is checked by the same parse the restore uses, never imported. */
describe('verifyCopy', () => {
  const data = generateDemoData()

  it('passes an intact copy', async () => {
    expect(verifyCopy(await backupText(data), data).ok).toBe(true)
  })

  it('reports a truncated file as damaged, in plain words', async () => {
    const text = await backupText(data)
    const r = verifyCopy(text.slice(0, Math.floor(text.length / 2)), data)
    expect(r).toEqual({ ok: false, message: DAMAGED_COPY })
    expect(DAMAGED_COPY).toBe('This copy could not be read back. Try saving again.')
  })

  it('reports a file that parses but lost records as damaged', async () => {
    const lost = { ...data, entries: data.entries.slice(0, 1), workouts: [] }
    expect(verifyCopy(await backupText(lost), data).ok).toBe(false)
  })

  it('reports a file of the wrong shape as damaged', () => {
    expect(verifyCopy('{}', data).ok).toBe(false)
    expect(verifyCopy('', data).ok).toBe(false)
  })
})
