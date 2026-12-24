import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { PasscodeCard } from './PasscodeCard'
import { decryptString } from '../../lib/crypto'
import { DATA_KEY_STORE, lockDataKey, openDataKey } from '../../lib/dataKey'
import { getImage, putImage } from '../../lib/imageStore'
import { readEncryptedRaw } from '../../lib/storage'
import { installFakeIndexedDB } from '../../test/fakeIndexedDB'

// Change passcode through the real store: afterwards the journal blob, the data
// key and a photo open with the NEW passcode and the old one opens nothing.
const OLD = 'old-passcode-1'
const NEW = 'new-passcode-2'
const PHOTO = 'data:image/jpeg;base64,STOREPHOTO'

beforeEach(() => { installFakeIndexedDB(); lockDataKey() })
afterEach(() => { cleanup(); localStorage.clear(); lockDataKey() })

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
function fill(pc: string) {
  fireEvent.change(screen.getByLabelText('Passcode'), { target: { value: pc } })
  fireEvent.change(screen.getByLabelText('Confirm'), { target: { value: pc } })
}
const wraps = () => JSON.parse(localStorage.getItem(DATA_KEY_STORE) ?? '{"wraps":[]}').wraps.length as number

describe('PasscodeCard: change passcode', () => {
  it('moves the journal and the data key to the new passcode and leaves photos readable', async () => {
    render(<ConfirmProvider><JournalProvider><PasscodeCard /></JournalProvider></ConfirmProvider>)
    fill(OLD)
    press('Encrypt journal')
    await waitFor(() => { expect(readEncryptedRaw()).not.toBeNull(); expect(wraps()).toBe(1) }, { timeout: 8000 })
    const id = await putImage(PHOTO) // sealed under the key the store opened
    expect(await getImage(id)).toBe(PHOTO)

    await waitFor(() => expect(screen.getByRole('button', { name: 'Change passcode' })).toBeTruthy())
    fill(NEW)
    press('Change passcode')
    await waitFor(async () => {
      const blob = readEncryptedRaw()!
      await expect(decryptString(blob, NEW)).resolves.toBeTruthy()
      expect(wraps()).toBe(1) // old wrap dropped last
    }, { timeout: 15000 })

    // "reload": memory gone, storage only
    await expect(decryptString(readEncryptedRaw()!, OLD)).rejects.toBeTruthy()
    lockDataKey()
    await expect(openDataKey(OLD)).rejects.toBeTruthy()
    await openDataKey(NEW)
    expect(await getImage(id)).toBe(PHOTO)
  }, 40000)
})
