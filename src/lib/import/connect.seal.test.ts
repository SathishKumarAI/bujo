import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { connectionsSettled, loadConnection, releaseConnections, saveConnection, sealConnections } from './connect'
import { lockDataKey, openDataKey } from '../dataKey'

const KEY = 'bujo:health:oura'
const conn = { accessToken: 'AT-SECRET', refreshToken: 'RT-SECRET', expiresAt: 1 }
const realSet = Storage.prototype.setItem

beforeEach(() => { localStorage.clear(); lockDataKey(); saveConnection('oura', null) })
afterEach(() => { Storage.prototype.setItem = realSet })

describe('DATA-2 health tokens under a passcode', () => {
  it('stores a token as a sealed blob, not plaintext, while a passcode is set', async () => {
    await openDataKey('s3cret-pass')
    saveConnection('oura', conn)
    await connectionsSettled()
    const raw = localStorage.getItem(KEY)!
    expect(raw).not.toContain('SECRET')
    expect(JSON.parse(raw)).toMatchObject({ v: 3 })
    expect(loadConnection('oura')?.accessToken).toBe('AT-SECRET') // in memory while unlocked
  })

  it('seals the Garmin owner passphrase too (it rides as refreshToken)', async () => {
    await openDataKey('s3cret-pass')
    saveConnection('garmin' as never, { ...conn, refreshToken: 'owner-passphrase-xyz' })
    await connectionsSettled()
    expect(localStorage.getItem('bujo:health:garmin')).not.toContain('owner-passphrase-xyz')
  })

  it('migrates an old plain token, and an interrupted write keeps the plain one', async () => {
    localStorage.setItem(KEY, JSON.stringify(conn))
    await openDataKey('s3cret-pass')
    Storage.prototype.setItem = () => { throw new Error('quota') }
    await expect(sealConnections()).rejects.toThrow()
    Storage.prototype.setItem = realSet
    expect(JSON.parse(localStorage.getItem(KEY)!).accessToken).toBe('AT-SECRET')
    await sealConnections()
    expect(localStorage.getItem(KEY)).not.toContain('SECRET')
  })

  it('sealed text this key cannot open: no connection is reported, and nothing is rewritten', async () => {
    await openDataKey('s3cret-pass')
    localStorage.setItem(KEY, JSON.stringify({ v: 3, iv: 'AAAAAAAAAAAAAAAA', data: 'AAAA' }))
    expect(loadConnection('oura')).toBeNull()
    await expect(sealConnections()).rejects.toBeTruthy()
    expect(localStorage.getItem(KEY)).toContain('"data":"AAAA"')
  })

  it('removing the passcode writes plain tokens back; locked, it throws and changes nothing', async () => {
    localStorage.setItem(KEY, JSON.stringify(conn))
    await openDataKey('s3cret-pass')
    await sealConnections()
    const sealed = localStorage.getItem(KEY)
    lockDataKey()
    await expect(releaseConnections()).rejects.toBeTruthy()
    expect(localStorage.getItem(KEY)).toBe(sealed)
    await openDataKey('s3cret-pass')
    await releaseConnections()
    expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ accessToken: 'AT-SECRET', refreshToken: 'RT-SECRET' })
  })
})
