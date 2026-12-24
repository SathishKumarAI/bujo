import { beforeEach, describe, expect, it } from 'vitest'
import { installFakeIndexedDB, rows } from '../test/fakeIndexedDB'
import { DATA_KEY_STORE, lockDataKey, openDataKey, prepareRewrap } from './dataKey'
import { decryptString, encryptString } from './crypto'
import { getImage, putImage } from './imageStore'
import { loadConnection, saveConnection, connectionsSettled, sealConnections } from './import/connect'
import { readEncryptedRaw, writeEncrypted } from './storage'

// A passcode CHANGE writes three values (`dataKey.ts` header). A crash between
// any two must leave the journal, the photos and the tokens openable with the
// old passcode or the new one. `unlockWith` is the app's unlock, minus React:
// the journal blob first, then the data key, then what the key guards.
const OLD = 'old-passcode-1'
const NEW = 'new-passcode-2'
const PHOTO = 'data:image/jpeg;base64,PHOTOBYTES'
const conn = { accessToken: 'AT-1', refreshToken: 'RT-1', expiresAt: 1 }

async function unlockWith(pc: string) {
  lockDataKey()
  const journal = await decryptString(readEncryptedRaw()!, pc) // throws on a wrong passcode
  await openDataKey(pc)
  return journal
}

let photoId = ''
async function setUp() {
  await openDataKey(OLD)
  writeEncrypted(await encryptString('JOURNAL', OLD))
  photoId = await putImage(PHOTO)
  saveConnection('oura', conn)
  await connectionsSettled()
}

beforeEach(() => { installFakeIndexedDB(); localStorage.clear(); lockDataKey(); saveConnection('oura', null) })

/** Everything the app would show after unlocking with `pc`, or null when `pc` does not unlock. */
async function everythingWith(pc: string) {
  try {
    const journal = await unlockWith(pc)
    await sealConnections()
    return { journal, photo: await getImage(photoId), token: loadConnection('oura')?.accessToken }
  } catch { return null }
}
const OK = { journal: 'JOURNAL', photo: PHOTO, token: 'AT-1' }

describe('the data key', () => {
  it('seals photos and tokens under one key; neither is rewritten by a change', async () => {
    await setUp()
    const photoBefore = rows.get(photoId)
    const tokenBefore = localStorage.getItem('bujo:health:oura')
    const rewrap = await prepareRewrap(NEW)
    rewrap.overlap(); writeEncrypted(await encryptString('JOURNAL', NEW)); rewrap.finish()
    expect(rows.get(photoId)).toBe(photoBefore)
    expect(localStorage.getItem('bujo:health:oura')).toBe(tokenBefore)
    expect(await everythingWith(NEW)).toEqual(OK)
    expect(await everythingWith(OLD)).toBeNull()
  })

  it('stores only wraps, never the raw key', async () => {
    await setUp()
    const wraps = JSON.parse(localStorage.getItem(DATA_KEY_STORE)!).wraps
    expect(wraps).toHaveLength(1)
    expect(Object.keys(wraps[0]).sort()).toEqual(['data', 'iv', 'salt', 'v'])
  })

  it('a crash between ANY two writes of a change leaves everything opening with the old or the new passcode', async () => {
    // stop 0: nothing written; 1: overlap written; 2: journal flipped; 3: finished.
    const expected: Record<number, { old: boolean; new: boolean }> = {
      0: { old: true, new: false },
      1: { old: true, new: false },
      2: { old: false, new: true },
      3: { old: false, new: true },
    }
    for (const stop of [0, 1, 2, 3]) {
      localStorage.clear(); installFakeIndexedDB(); lockDataKey(); saveConnection('oura', null)
      await setUp()
      const rewrap = await prepareRewrap(NEW)
      const newJournal = await encryptString('JOURNAL', NEW)
      if (stop >= 1) rewrap.overlap()
      if (stop >= 2) writeEncrypted(newJournal)
      if (stop >= 3) rewrap.finish()
      // "reload": the tab is gone, only storage remains
      const withOld = await everythingWith(OLD)
      const withNew = await everythingWith(NEW)
      expect(withOld, `stop ${stop} old`).toEqual(expected[stop].old ? OK : null)
      expect(withNew, `stop ${stop} new`).toEqual(expected[stop].new ? OK : null)
    }
  }, 30_000) // four set-ups and eight unlocks, each a PBKDF2 derivation: over 5s on a CI runner

  it('unlocking after a change stopped before its last write drops the old wrap', async () => {
    await setUp()
    const rewrap = await prepareRewrap(NEW)
    rewrap.overlap()
    writeEncrypted(await encryptString('JOURNAL', NEW)) // stop 2: the tab dies here
    expect(JSON.parse(localStorage.getItem(DATA_KEY_STORE)!).wraps).toHaveLength(2)
    expect(await everythingWith(NEW)).toEqual(OK)
    expect(JSON.parse(localStorage.getItem(DATA_KEY_STORE)!).wraps).toHaveLength(1)
    lockDataKey()
    await expect(openDataKey(OLD)).rejects.toThrow()
  })

  it('a failed re-wrap write changes nothing: the old passcode still opens everything', async () => {
    await setUp()
    const before = localStorage.getItem(DATA_KEY_STORE)
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = () => { throw new Error('quota') }
    try {
      const rewrap = await prepareRewrap(NEW)
      expect(() => rewrap.overlap()).toThrow()
    } finally { Storage.prototype.setItem = real }
    expect(localStorage.getItem(DATA_KEY_STORE)).toBe(before)
    expect(await everythingWith(OLD)).toEqual(OK)
  })

  it('a wrap that fails its check aborts before any write', async () => {
    await setUp()
    lockDataKey() // no key in memory: nothing to wrap
    const before = localStorage.getItem(DATA_KEY_STORE)
    await expect(prepareRewrap(NEW)).rejects.toThrow()
    expect(localStorage.getItem(DATA_KEY_STORE)).toBe(before)
  })

  it('a wrong passcode does not open the key', async () => {
    await setUp()
    lockDataKey()
    await expect(openDataKey('nope-nope-1')).rejects.toThrow()
  })
})
