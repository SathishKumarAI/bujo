import { beforeEach, describe, expect, it } from 'vitest'
import { installFakeIndexedDB, rows } from '../test/fakeIndexedDB'
import { getImage, putImage, releasePhotos, sealPhotos } from './imageStore'
import { lockDataKey, openDataKey } from './dataKey'

const PHOTO = 'data:image/jpeg;base64,/9j/SECRETPIXELS'
const onDisk = () => [...rows.values()].join('\n')

beforeEach(() => { installFakeIndexedDB(); localStorage.clear(); lockDataKey() })

describe('DATA-1 photos under a passcode', () => {
  it('writes a photo as ciphertext, never as a data URL, while a passcode is set', async () => {
    await openDataKey('s3cret-pass')
    const id = await putImage(PHOTO)
    expect(onDisk()).not.toContain('data:image')
    expect(onDisk()).not.toContain('SECRETPIXELS')
    expect(onDisk()).toMatch(/^\{"v":3,"iv"/)
    expect(await getImage(id)).toBe(PHOTO)
  })

  it('still writes plain with no passcode, and reads a legacy inline value', async () => {
    const id = await putImage(PHOTO)
    expect(rows.get(id)).toBe(PHOTO)
    expect(await getImage('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA')
  })

  it('shows nothing while locked (no session passcode)', async () => {
    await openDataKey('s3cret-pass')
    const id = await putImage(PHOTO)
    lockDataKey()
    expect(await getImage(id)).toBeUndefined()
  })

  it('seals existing plain photos, readable after, and a second run does nothing', async () => {
    const a = await putImage(PHOTO)
    const b = await putImage(PHOTO + 'B')
    await openDataKey('s3cret-pass')
    expect(await sealPhotos()).toBe(2)
    expect(onDisk()).not.toContain('SECRETPIXELS')
    lockDataKey()
    await openDataKey('s3cret-pass') // a later unlock
    expect(await getImage(a)).toBe(PHOTO)
    expect(await getImage(b)).toBe(PHOTO + 'B')
    expect(await sealPhotos()).toBe(0)
  })

  it('never reuses an IV across photos', async () => {
    await openDataKey('s3cret-pass')
    await putImage(PHOTO)
    await putImage(PHOTO)
    const [x, y] = [...rows.values()].map((v) => JSON.parse(v))
    expect(x.iv).not.toBe(y.iv)
  })

  it('an interrupted seal loses nothing: every photo is old or new, both readable', async () => {
    const ids = [await putImage(PHOTO), await putImage(PHOTO + '2'), await putImage(PHOTO + '3')]
    await openDataKey('s3cret-pass')
    const real = rows.set.bind(rows)
    let writes = 0
    rows.set = (k, v) => { if (++writes > 1) throw new Error('tab closed'); return real(k, v) }
    await expect(sealPhotos()).rejects.toBeTruthy()
    rows.set = real
    lockDataKey()
    await openDataKey('s3cret-pass')
    expect(await Promise.all(ids.map((i) => getImage(i)))).toEqual([PHOTO, PHOTO + '2', PHOTO + '3'])
    expect(await sealPhotos()).toBe(2) // resumes
    expect(onDisk()).not.toContain('SECRETPIXELS')
  })

  it('removing the passcode decrypts them back; locked, it throws and changes nothing', async () => {
    await openDataKey('s3cret-pass')
    const id = await putImage(PHOTO)
    const before = rows.get(id)
    lockDataKey()
    await expect(releasePhotos()).rejects.toThrow()
    expect(rows.get(id)).toBe(before)
    await openDataKey('s3cret-pass')
    await releasePhotos()
    expect(rows.get(id)).toBe(PHOTO)
  })
})
