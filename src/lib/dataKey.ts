// The data key: ONE random AES-GCM 256 key that seals device data (photos in
// IndexedDB, health tokens in localStorage) while a passcode is set.
//
// OWNS: making the key, wrapping it under the passcode (`bujo:dk`), keeping it
// in memory while unlocked, and sealing and opening strings with it.
// DOES NOT OWN: which values get sealed (`imageStore.ts`, `import/connect.ts`)
// or the journal blob (`storage.ts` `bujo:enc`, keyed by the passcode itself).
//
// Why a key and not the passcode: a passcode CHANGE must never strand data.
// Photos and tokens are not rewritten on a change; only the small wrapped key
// is. `bujo:dk` holds a LIST of wraps of the same key, each an `EncryptedBlob`
// (`crypto.ts`: PBKDF2 600k + AES-GCM, fresh salt and IV per wrap). A change
// writes three values in this order, and every stop between them opens:
//   1. `bujo:dk` = [old wrap, new wrap]   old passcode opens journal and key;
//                                         the new passcode opens only the key
//   2. `bujo:enc` = journal under the new passcode (the single flip)
//   3. `bujo:dk` = [new wrap]             drop the old wrap
// After 1 the old passcode opens everything. After 2 the new one does. Unlock
// accepts whichever wrap the typed passcode opens.
//
// Sealed text is `{"v":3,"iv":...,"data":...}`: a fresh 12-byte IV per value
// under one key (random 96-bit IVs are safe far beyond a person's photo count).
// The key and its raw bytes live only in this module's memory, never stored
// unwrapped. A module variable dies with the tab, which is what "unlocked" means.
import { encryptString, decryptString, isEncryptedBlob, type EncryptedBlob } from './crypto'

export const DATA_KEY_STORE = 'bujo:dk'
/** Every sealed value starts with this exact text. */
export const SEALED_PREFIX = '{"v":3,'

const enc = new TextEncoder()
const dec = new TextDecoder()
// Chunked: spreading a photo-sized array into fromCharCode overflows the stack.
const b64 = (u: Uint8Array) => {
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

let live: { raw: Uint8Array; key: CryptoKey } | null = null

const ls = (): Storage | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

/** Is a data key open in memory? */
export const dataKeyOpen = (): boolean => live != null
/** Is this stored text one of ours (so it must not be shown as plain)? */
export const isSealedText = (v: unknown): v is string => typeof v === 'string' && v.startsWith(SEALED_PREFIX)
/** Forget the key from memory (lock, erase). Storage is untouched. */
export const lockDataKey = (): void => { live = null }

async function adopt(raw: Uint8Array): Promise<void> {
  const key = await crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt'])
  live = { raw, key }
}

function readWraps(): EncryptedBlob[] {
  try {
    const x = JSON.parse(ls()?.getItem(DATA_KEY_STORE) ?? 'null')
    return Array.isArray(x?.wraps) ? x.wraps.filter(isEncryptedBlob) : []
  } catch { return [] }
}
const writeWraps = (wraps: EncryptedBlob[]) => ls()?.setItem(DATA_KEY_STORE, JSON.stringify({ wraps }))
const wrap = (raw: Uint8Array, pc: string) => encryptString(b64(raw), pc)

/**
 * Unlock, and set a passcode: open the data key with `pc` (any wrap it opens),
 * or make a new one when none is stored. Throws when wraps exist and `pc`
 * opens none, which cannot happen for a passcode that opened the journal.
 */
export async function openDataKey(pc: string): Promise<void> {
  const wraps = readWraps()
  if (wraps.length === 0) {
    const raw = crypto.getRandomValues(new Uint8Array(32))
    const w = await wrap(raw, pc)
    if (b64(raw) !== (await decryptString(w, pc))) throw new Error('The new data key failed its check.')
    writeWraps([w])
    await adopt(raw)
    return
  }
  for (const w of wraps) {
    let raw: Uint8Array
    try { raw = unb64(await decryptString(w, pc)) } catch { continue /* try the next wrap */ }
    await adopt(raw)
    // A change that stopped between its last two writes leaves the other
    // passcode's wrap behind. Callers open the journal with `pc` first, so
    // `pc` is the live passcode and the other wrap can go.
    if (wraps.length > 1) writeWraps([w])
    return
  }
  throw new Error('This passcode does not open the stored data key.')
}

/**
 * Passcode CHANGE, step 1 and 3 of the order above. Builds and verifies the
 * new wrap in memory first; nothing is written until `overlap()`.
 */
export async function prepareRewrap(newPc: string): Promise<{ overlap: () => void; finish: () => void; abort: () => void }> {
  if (!live) throw new Error('The data key is locked.')
  const old = readWraps()
  const next = await wrap(live.raw, newPc)
  if (b64(live.raw) !== (await decryptString(next, newPc))) throw new Error('The new wrap failed its check.')
  return { overlap: () => writeWraps([...old, next]), finish: () => writeWraps([next]), abort: () => writeWraps(old) }
}

/** Remove the passcode: forget the key everywhere. Call AFTER photos and tokens are plain again. */
export function discardDataKey(): void {
  live = null
  ls()?.removeItem(DATA_KEY_STORE)
}

/** Seal a string. Needs the key open. */
export async function sealText(plain: string): Promise<string> {
  if (!live) throw new Error('The data key is locked.')
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, live.key, enc.encode(plain))
  return JSON.stringify({ v: 3, iv: b64(iv), data: b64(new Uint8Array(ct)) })
}

/** Open sealed text, or undefined when locked or it does not open (never a half value). */
export async function openText(sealed: string): Promise<string | undefined> {
  if (!live) return undefined
  try {
    const { iv, data } = JSON.parse(sealed)
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) as BufferSource }, live.key, unb64(data) as BufferSource)
    return dec.decode(pt)
  } catch { return undefined }
}
