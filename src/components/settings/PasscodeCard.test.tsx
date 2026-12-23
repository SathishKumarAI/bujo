import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { PasscodeCard } from './PasscodeCard'
import { encryptString } from '../../lib/crypto'
import { emptyJournal, STORAGE_ENC_KEY, writeEncrypted } from '../../lib/storage'

/**
 * DATA-3: a new passcode needs 8 characters, and an old shorter one still
 * opens the journal. The rule is for new passcodes only; refusing an old one
 * at unlock would lock its owner out of their own data.
 */

afterEach(() => { cleanup(); localStorage.clear() })

const mount = () => render(<ConfirmProvider><JournalProvider><PasscodeCard /></JournalProvider></ConfirmProvider>)

function setTo(pc: string) {
  fireEvent.change(screen.getByLabelText('Passcode'), { target: { value: pc } })
  fireEvent.change(screen.getByLabelText('Confirm'), { target: { value: pc } })
  fireEvent.click(screen.getByRole('button', { name: 'Encrypt journal' }))
}

describe('PasscodeCard', () => {
  it('says the rule before anything is typed', () => {
    mount()
    expect(screen.getByText('At least 8 characters.')).toBeTruthy()
  })

  it('refuses a passcode of 7 characters and writes nothing encrypted', async () => {
    mount()
    setTo('1234567')
    expect((await screen.findByRole('alert')).textContent).toMatch(/at least 8 characters/i)
    expect(localStorage.getItem(STORAGE_ENC_KEY)).toBeNull()
  })

  it('accepts a passcode of 8 characters and encrypts the journal', async () => {
    mount()
    setTo('12345678')
    await waitFor(() => expect(localStorage.getItem(STORAGE_ENC_KEY)).not.toBeNull(), { timeout: 5000 })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a journal locked with an old 4-character passcode still unlocks', async () => {
    const j = emptyJournal()
    writeEncrypted(await encryptString(JSON.stringify(j), '1234'))
    render(<ConfirmProvider><JournalProvider><p>journal open</p></JournalProvider></ConfirmProvider>)
    fireEvent.change(screen.getByLabelText('Passcode'), { target: { value: '1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByText('journal open', {}, { timeout: 5000 })).toBeTruthy()
  })
})
