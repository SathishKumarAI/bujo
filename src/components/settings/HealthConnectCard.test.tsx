import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { JournalProvider } from '../../store'
import { ConfirmProvider } from '../ConfirmDialog'
import { HealthConnectCard } from './HealthConnectCard'
import { loadConnection, saveConnection } from '../../lib/import/connect'
import { HEALTH_PROVIDERS } from '../../lib/import/providers'

const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })))

afterEach(() => { cleanup(); vi.unstubAllGlobals(); saveConnection('oura', null); saveConnection('google-health', null); localStorage.clear() })

const mount = () => render(<ConfirmProvider><JournalProvider><HealthConnectCard /></JournalProvider></ConfirmProvider>)

describe('Connected devices', () => {
  it('with no keys in Vercel, the row says Not set up and its sheet names the env vars', async () => {
    answer({ configured: false, clientId: null })
    mount()
    const row = await screen.findByRole('button', { name: /Oura.*Not set up/ })
    expect(row.getAttribute('aria-haspopup')).toBe('dialog') // `opensSheet`, so the a11y gate scans it
    fireEvent.click(row)
    expect(await screen.findByText(/OURA_CLIENT_ID and OURA_CLIENT_SECRET/)).toBeTruthy()
  })

  it('a dev server with no function (HTML back) reads as Not set up, not as an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })))
    mount()
    expect(await screen.findAllByRole('button', { name: /Not set up/ })).toHaveLength(HEALTH_PROVIDERS.length)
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
