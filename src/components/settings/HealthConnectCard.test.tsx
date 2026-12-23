import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { HealthConnectCard } from './HealthConnectCard'
import { loadConnection, saveConnection } from '../../lib/import/connect'
import { HEALTH_PROVIDERS } from '../../lib/import/providers'

const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })))

afterEach(() => { cleanup(); vi.unstubAllGlobals(); saveConnection('oura', null); saveConnection('garmin', null); saveConnection('google-health', null); localStorage.clear() })

const mount = () => render(<ConfirmProvider><JournalProvider><HealthConnectCard /></JournalProvider></ConfirmProvider>)

describe('Connected devices', () => {
  // Task 10: a provider that cannot work is not drawn, not even disabled.
  it('with no keys in Vercel, nothing is drawn: no row, no group title', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ configured: false, clientId: null }), { headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)
    const { container } = mount()
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(HEALTH_PROVIDERS.length))
    await new Promise((r) => setTimeout(r, 0))
    expect(container.textContent).toBe('')
    expect(screen.queryByText(/Oura|Garmin|Google Health|Connected devices/)).toBeNull()
  })

  it('a dev server with no function (HTML back) draws nothing, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })))
    const { container } = mount()
    await new Promise((r) => setTimeout(r, 0))
    expect(container.textContent).toBe('')
  })

  it('only the configured provider is drawn', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes('provider=oura') ? { configured: true, clientId: 'cid' } : { configured: false, clientId: null },
    ), { headers: { 'content-type': 'application/json' } })))
    mount()
    expect(await screen.findByRole('button', { name: /Connect Oura/ })).toBeTruthy()
    expect(screen.queryByText(/Garmin|Google Health/)).toBeNull()
  })

  it('with keys, it offers Connect', async () => {
    answer({ configured: true, clientId: 'cid' })
    mount()
    expect(await screen.findByRole('button', { name: /Connect Oura/ })).toBeTruthy()
  })

  it('a Google sign-in that expired says why Google asks again every week', async () => {
    answer({ configured: true, clientId: 'cid' })
    saveConnection('google-health', { accessToken: 'x', expiresAt: 0, reconnect: true, status: 'Connect again (Google asks every 7 days while the app is in testing)' })
    mount()
    const row = await screen.findByRole('button', { name: /Connect Google Health again/ })
    expect(row.textContent).toMatch(/Google asks every 7 days while the app is in testing/)
  })

  it('Disconnect asks first, names what stays, and only then forgets the token', async () => {
    answer({ revoked: true })
    saveConnection('oura', { accessToken: 'at-1', expiresAt: Date.now() + 1e7, lastFetchAt: Date.now(), status: 'Nothing new' })
    mount()
    expect(screen.getByText(/Connected · last fetched just now · Nothing new/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Disconnect/ }))
    expect(await screen.findByText(/Days already imported stay in your journal/)).toBeTruthy()
    expect(loadConnection('oura')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    await vi.waitFor(() => expect(loadConnection('oura')).toBeNull())
  })
})

describe('Connected devices, Garmin (a key the owner holds)', () => {
  it('configured with no client id still offers Connect, and only once a passphrase is typed', async () => {
    answer({ configured: true, clientId: null })
    mount()
    expect(await screen.findByText('Connect Garmin')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Connect Garmin/ })).toBeNull()
    fireEvent.change(screen.getByLabelText('Passphrase'), { target: { value: 'pw' } })
    expect(screen.getByRole('button', { name: /Connect Garmin/ })).toBeTruthy()
  })

  it('a wrong passphrase says so on the row and stores nothing', async () => {
    answer({ configured: true, clientId: null })
    mount()
    fireEvent.change(await screen.findByLabelText('Passphrase'), { target: { value: 'wrong' } })
    answer({ error: 'wrong passphrase' }, 401)
    fireEvent.click(screen.getByRole('button', { name: /Connect Garmin/ }))
    expect(await screen.findByText(/that passphrase is not the one set in Vercel/)).toBeTruthy()
    expect(loadConnection('garmin')).toBeNull()
  })

  it('the right passphrase connects, and the passphrase is kept for the daily re-mint', async () => {
    answer({ configured: true, clientId: null })
    mount()
    fireEvent.change(await screen.findByLabelText('Passphrase'), { target: { value: 'right' } })
    answer({ accessToken: 'gm-at', expiresIn: 86400 })
    fireEvent.click(screen.getByRole('button', { name: /Connect Garmin/ }))
    await vi.waitFor(() => expect(loadConnection('garmin')).toMatchObject({ accessToken: 'gm-at', refreshToken: 'right' }))
  })
})
