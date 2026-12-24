import { afterEach, describe, expect, it } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sealsIdle } from '../lib/tabSync'
import { generateDemoData } from '../lib/demo'
import { COVER_TITLE, gatesOf, tabsOf } from '../components/shell/sections'
import { mount, store, tree } from '../test/cycleLater'

/** HIDE THIS PAGE, feature 5 of the Cycle brief's "Later" list: the cover, its passcode and the plain name. */
afterEach(() => localStorage.clear())

describe('Cycle · hide this page', () => {
  it('with no passcode, the control says one is needed and offers Settings', () => {
    mount()
    expect(screen.queryByRole('button', { name: 'Hide this page' })).toBeNull()
    expect(document.body.textContent).toContain('Hiding this page needs a passcode.')
    expect(screen.getByRole('button', { name: 'Set a passcode in Settings' })).toBeTruthy()
  })

  it('a stored cover survives a reload and names nothing about cycles', () => {
    mount((d) => { d.settings.cycleHidden = true })
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/cycle|period|fertil|bleed|ovulat|pregnan/i)
    expect(document.title).not.toMatch(/cycle/i)
    expect(screen.queryByText('Are you bleeding today?')).toBeNull()
  })

  it('a covered page is named plainly in every menu that names it, phone and desktop', () => {
    const d = generateDemoData()
    d.settings.cycleHidden = true
    for (const phone of [false, true]) {
      const tab = tabsOf('body', gatesOf(d.settings), phone).find((t) => t.view === 'cycle')
      expect(tab?.label).toBe(COVER_TITLE)
      expect(tab?.hint).toBeUndefined()
    }
    d.settings.cycleHidden = undefined
    expect(tabsOf('body', gatesOf(d.settings)).find((t) => t.view === 'cycle')?.label).toBe('Cycle')
  })

  it('covers on one press, survives a reload, refuses the wrong passcode and opens with the right one', async () => {
    const { unmount } = mount()
    await act(async () => { await store().setPasscode('4321') })
    await userEvent.click(await screen.findByRole('button', { name: 'Hide this page' }))
    expect(screen.queryByText('Are you bleeding today?')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Nothing to show' })).toBeTruthy()

    // Reload: the journal is locked, so unlock it, and the cover is still up.
    await act(async () => { await sealsIdle() })
    unmount()
    render(tree())
    await userEvent.type(await screen.findByLabelText('Passcode'), '4321')
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    const cover = (await screen.findByRole('heading', { name: 'Nothing to show' })).closest('section') as HTMLElement
    expect(document.body.textContent).not.toMatch(/cycle|period|fertil|bleed/i)

    await userEvent.type(within(cover).getByLabelText('Passcode'), '0000')
    await userEvent.click(within(cover).getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('alert').textContent).toBe('That passcode did not open it.')
    expect(screen.queryByText('Are you bleeding today?')).toBeNull()

    await userEvent.type(within(cover).getByLabelText('Passcode'), '4321')
    await userEvent.click(within(cover).getByRole('button', { name: 'Open' }))
    await waitFor(() => expect(screen.getByText('Are you bleeding today?')).toBeTruthy())
    expect(store().data.settings.cycleHidden).toBeFalsy()
  })
})
