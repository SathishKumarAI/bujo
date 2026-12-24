import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { JournalProvider, useJournal } from './store'
import { STORAGE_KEY, STORAGE_ENC_KEY, readRev, readEncryptedRaw } from './lib/storage'
import { decryptString } from './lib/crypto'
import { sealsIdle } from './lib/tabSync'

// A slow decrypt, like a busy CI runner: the echo of a tab's own write is
// still being read when the next edit lands. This is what once made a tab
// write the same journal twice, a moment after the test had looked.
vi.mock('./lib/crypto', async (orig) => {
  const m = await orig<typeof import('./lib/crypto')>()
  return { ...m, decryptString: async (...a: Parameters<typeof m.decryptString>) => { await new Promise((r) => setTimeout(r, 40)); return m.decryptString(...a) } }
})
import { merge3 } from './lib/merge3'
import { emptyJournal } from './lib/storage'
import { eraseDevice } from './lib/wipe'
import { wipeHooks } from './lib/tabSync'

/**
 * Two open tabs = two providers sharing one localStorage. Browsers fire the
 * `storage` event in the OTHER tabs only; here the event reaches both, which
 * also proves a tab seeing its own write is harmless.
 */
type Store = ReturnType<typeof useJournal>
const D = '2026-12-23'
const tabs: Record<string, { current: Store | null }> = { A: { current: null }, B: { current: null } }

function Tab({ name }: { name: string }) {
  const s = useJournal()
  useEffect(() => { tabs[name].current = s })
  const [draft, setDraft] = useState('')
  return <input aria-label={`draft ${name}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
}

const realSet = Storage.prototype.setItem
let mute = false
let encWrites = 0
beforeEach(() => {
  tabs.A.current = null
  tabs.B.current = null
  mute = false
  encWrites = 0
  localStorage.clear()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
    realSet.call(this, k, v)
    if (k === STORAGE_ENC_KEY) encWrites++
    if (!mute) window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: v }))
  })
})
// Sealed writes finish before the next test clears storage.
afterEach(async () => { await sealsIdle(); cleanup(); await sealsIdle(); vi.restoreAllMocks() })

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)) })
const A = () => tabs.A.current!
const B = () => tabs.B.current!

async function openTwoTabs() {
  render(<JournalProvider><Tab name="A" /></JournalProvider>)
  render(<JournalProvider><Tab name="B" /></JournalProvider>)
  await settle()
}
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
const habitId = (s: Store, name: string) => s.data.habits.find((h) => h.name === name)!.id

describe('two tabs never erase each other', () => {
  it('habit marks made in both tabs both survive (the tested problem)', async () => {
    await openTwoTabs()
    const veg = habitId(A(), 'Vegetables')
    const vit = habitId(A(), 'Vitamins')
    act(() => A().toggleHabit(D, veg))
    await settle()
    act(() => B().toggleHabit(D, vit))
    await settle()
    expect(stored().habitLog[D].sort()).toEqual([veg, vit].sort())
    expect([...A().data.habitLog[D]].sort()).toEqual([veg, vit].sort())
    expect([...B().data.habitLog[D]].sort()).toEqual([veg, vit].sort())
    expect(readRev()).toBeGreaterThan(0)
  })

  it('a habit unmarked in one tab does not come back', async () => {
    await openTwoTabs()
    const veg = habitId(A(), 'Vegetables')
    const ex = habitId(A(), 'Exercise')
    act(() => A().toggleHabit(D, veg))
    act(() => A().toggleHabit(D, ex))
    await settle()
    expect([...B().data.habitLog[D]].sort()).toEqual([veg, ex].sort())
    act(() => B().toggleHabit(D, veg)) // unmark
    await settle()
    act(() => A().toggleHabit(D, habitId(A(), 'Vitamins'))) // other tab edits meanwhile
    await settle()
    for (const s of [A(), B()]) expect(s.data.habitLog[D].includes(veg)).toBe(false)
    expect(stored().habitLog[D].includes(veg)).toBe(false)
    expect(stored().habitLog[D]).toHaveLength(2)
  })

  it('tasks and notes: add in each tab, edit and remove across tabs', async () => {
    await openTwoTabs()
    act(() => A().addEntry(D, 't task from A'))
    await settle()
    act(() => B().addEntry(D, 'n note from B'))
    await settle()
    for (const s of [A(), B()]) expect(s.data.entries.map((e) => e.text).sort()).toEqual(['note from B', 'task from A'])
    const task = A().data.entries.find((e) => e.text === 'task from A')!
    const note = A().data.entries.find((e) => e.text === 'note from B')!
    act(() => B().updateEntry(task.id, { text: 'task edited in B' }))
    await settle()
    act(() => A().deleteEntry(note.id))
    await settle()
    for (const s of [A(), B()]) expect(s.data.entries.map((e) => e.text)).toEqual(['task edited in B'])
    expect(stored().entries).toHaveLength(1)
  })

  it('food: add in each tab, edit and remove across tabs', async () => {
    await openTwoTabs()
    const food = (id: string, name: string) => ({ id, name, kcal: 100, protein: 1, carbs: 1, fat: 1 })
    act(() => A().setMetric(D, { foodLog: [food('f1', 'Rice')] }))
    await settle()
    act(() => B().setMetric(D, { foodLog: [...(B().data.metrics.find((m) => m.date === D)?.foodLog ?? []), food('f2', 'Dal')] }))
    await settle()
    const names = (s: Store) => (s.data.metrics.find((m) => m.date === D)?.foodLog ?? []).map((f) => f.name).sort()
    expect(names(A())).toEqual(['Dal', 'Rice'])
    expect(names(B())).toEqual(['Dal', 'Rice'])
    act(() => B().setMetric(D, { foodLog: (B().data.metrics.find((m) => m.date === D)!.foodLog ?? []).filter((f) => f.id !== 'f1') }))
    await settle()
    act(() => A().setMetric(D, { foodLog: (A().data.metrics.find((m) => m.date === D)!.foodLog ?? []).map((f) => (f.id === 'f2' ? { ...f, kcal: 250 } : f)) }))
    await settle()
    for (const s of [A(), B()]) {
      expect(names(s)).toEqual(['Dal'])
      expect(s.data.metrics.find((m) => m.date === D)!.foodLog![0].kcal).toBe(250)
    }
  })

  it('a draft being typed in a tab survives a change from the other tab', async () => {
    const user = userEvent.setup()
    await openTwoTabs()
    await user.type(screen.getByLabelText('draft A'), 'half a sentence')
    act(() => B().addEntry(D, 't from B'))
    await settle()
    expect(A().data.entries).toHaveLength(1)
    expect((screen.getByLabelText('draft A') as HTMLInputElement).value).toBe('half a sentence')
  })

  it('an item edited differently in both tabs is kept twice', async () => {
    await openTwoTabs()
    act(() => A().addEntry(D, 'n shared'))
    await settle()
    const id = A().data.entries[0].id
    // Events are muted, so each tab edits from the same old base.
    mute = true
    act(() => B().updateEntry(id, { text: 'from B' }))
    await settle()
    act(() => A().updateEntry(id, { text: 'from A' })) // rev check finds B's write and merges first
    await settle()
    mute = false
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }))
    await settle()
    const texts = (s: Store) => s.data.entries.map((e) => e.text).sort()
    expect(texts(A())).toEqual(['from A', 'from B'])
    expect(texts(B())).toEqual(['from A', 'from B'])
    expect(stored().entries).toHaveLength(2)
  })
})

describe('after a whole-journal replace in one tab', () => {
  it('the other tab does not bring back what the replace removed', async () => {
    await openTwoTabs()
    act(() => A().addEntry(D, 't keep me'))
    act(() => A().addEntry(D, 't remove me'))
    await settle()
    expect(B().data.entries).toHaveLength(2)
    // What a cloud pull or a restore does: swap the whole journal.
    act(() => A().replaceAll({ ...A().data, entries: A().data.entries.filter((e) => e.text === 'keep me') }))
    await settle()
    act(() => B().toggleHabit(D, habitId(B(), 'Vitamins'))) // B's next save merges first
    await settle()
    for (const s of [A(), B()]) expect(s.data.entries.map((e) => e.text)).toEqual(['keep me'])
    expect(stored().entries).toHaveLength(1)
    expect(stored().habitLog[D]).toHaveLength(1)
  })
})

// Key derivation is slow on a busy runner, so these wait for the CONDITION, not a clock.
const SLOW = { timeout: 20000 }
describe('with a passcode (bujo:enc)', { timeout: 40000 }, () => {
  const unsealed = async () => JSON.parse(await decryptString(readEncryptedRaw()!, 'pw'))
  const unlockB = async () => {
    const user = userEvent.setup()
    render(<JournalProvider><Tab name="B" /></JournalProvider>)
    await user.type(screen.getByLabelText('Passcode'), 'pw')
    await user.click(screen.getByRole('button', { name: 'Unlock' }))
    await waitFor(() => expect(tabs.B.current).not.toBeNull(), SLOW)
  }
  const sealWithA = async () => {
    render(<JournalProvider><Tab name="A" /></JournalProvider>)
    await settle()
    act(() => { void A().setPasscode('pw') }) // async since the data key: not awaited by act
    await waitFor(() => expect(localStorage.getItem(STORAGE_ENC_KEY)).not.toBeNull(), SLOW)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  }

  it('habits marked in two tabs both survive', async () => {
    await sealWithA()
    await unlockB()
    const veg = habitId(A(), 'Vegetables')
    const vit = habitId(A(), 'Vitamins')
    act(() => A().toggleHabit(D, veg))
    await waitFor(async () => expect((await unsealed()).habitLog[D]).toEqual([veg]), SLOW)
    act(() => B().toggleHabit(D, vit))
    await waitFor(async () => expect([...(await unsealed()).habitLog[D]].sort()).toEqual([veg, vit].sort()), SLOW)
    await waitFor(() => expect([...A().data.habitLog[D]].sort()).toEqual([veg, vit].sort()), SLOW)
    expect([...B().data.habitLog[D]].sort()).toEqual([veg, vit].sort())
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // never a plaintext copy
  })

  it('after the passcode changes in one tab, the other writes nothing under the old one', async () => {
    await sealWithA()
    await unlockB()
    await act(async () => { await A().setPasscode('pw-new') })
    await settle()
    await sealsIdle()
    act(() => B().toggleHabit(D, habitId(B(), 'Vitamins'))) // B still holds 'pw'
    await settle()
    await sealsIdle()
    await settle()
    // Still the new passcode's journal: a reload with 'pw-new' opens it, and the data key with it.
    const journal = JSON.parse(await decryptString(readEncryptedRaw()!, 'pw-new'))
    expect(journal.habitLog[D] ?? []).not.toContain(habitId(B(), 'Vitamins'))
    await expect(decryptString(readEncryptedRaw()!, 'pw')).rejects.toThrow()
    // A, the tab that changed it, keeps saving.
    act(() => A().toggleHabit(D, habitId(A(), 'Vegetables')))
    await waitFor(async () => expect(JSON.parse(await decryptString(readEncryptedRaw()!, 'pw-new')).habitLog[D]).toEqual([habitId(A(), 'Vegetables')]), SLOW)
  })

  it('a locked tab never writes over memory or storage', async () => {
    await sealWithA()
    render(<JournalProvider><Tab name="B" /></JournalProvider>) // starts locked
    await settle()
    expect(tabs.B.current).toBeNull()
    const veg = habitId(A(), 'Vegetables')
    act(() => A().toggleHabit(D, veg))
    await waitFor(async () => expect((await unsealed()).habitLog[D]).toEqual([veg]), SLOW)
    await sealsIdle() // every sealed write this tab queued has landed
    await settle()
    await sealsIdle()
    const [blob, rev, writes] = [localStorage.getItem(STORAGE_ENC_KEY), readRev(), encWrites]
    expect(writes).toBe(2) // sealing, then the habit: never a third, identical write
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_ENC_KEY }))
    await settle()
    await sealsIdle()
    expect(encWrites).toBe(writes)
    expect(localStorage.getItem(STORAGE_ENC_KEY)).toBe(blob)
    expect(readRev()).toBe(rev)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect([...A().data.habitLog[D]]).toEqual([veg])
  })
})

describe('erase everything in one tab (COD-712)', () => {
  const reload = vi.fn()
  beforeEach(() => { reload.mockReset(); wipeHooks.reload = reload })

  it('the other tab writes nothing after the erase and storage stays empty', async () => {
    await openTwoTabs()
    act(() => A().toggleHabit(D, habitId(A(), 'Vegetables')))
    await settle()
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
    await act(async () => { await eraseDevice() })
    await settle()
    act(() => B().toggleHabit(D, habitId(B(), 'Vitamins'))) // B still holds the old journal
    act(() => A().replaceAll(emptyJournal())) // what the erasing tab does next
    await settle()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(STORAGE_ENC_KEY)).toBeNull()
    expect(localStorage.getItem('bujo:wiped')).toBeNull() // marker is removed again
    expect(readRev()).toBe(0)
    expect(reload).toHaveBeenCalled()
  })

  it('a removed journal key alone does not freeze a tab', async () => {
    await openTwoTabs()
    act(() => A().toggleHabit(D, habitId(A(), 'Vegetables')))
    await settle()
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: null }))
    await settle()
    act(() => B().toggleHabit(D, habitId(B(), 'Vitamins')))
    await settle()
    expect(stored().habitLog[D]).toHaveLength(2)
    expect(reload).not.toHaveBeenCalled()
  })

  it('turning a passcode on and off in one tab does not freeze the other', async () => {
    await openTwoTabs()
    act(() => { void A().setPasscode('pw') }) // async since the data key: not awaited by act
    await waitFor(() => expect(localStorage.getItem(STORAGE_ENC_KEY)).not.toBeNull(), SLOW)
    act(() => { void A().setPasscode(null) }) // async since the data key: not awaited by act
    await waitFor(() => expect(localStorage.getItem(STORAGE_ENC_KEY)).toBeNull(), SLOW)
    await settle()
    act(() => B().toggleHabit(D, habitId(B(), 'Vitamins')))
    await waitFor(() => expect(stored().habitLog[D]).toEqual([habitId(B(), 'Vitamins')]), SLOW)
    expect(reload).not.toHaveBeenCalled()
  }, 40000)

  it('removing the demo keeps the other tab saving, and what it keeps is unchanged', async () => {
    await openTwoTabs()
    act(() => A().addEntry(D, 't sample'))
    await settle()
    act(() => A().replaceAll(emptyJournal())) // what "Remove demo data" does
    await settle()
    act(() => B().addEntry(D, 't made after'))
    await settle()
    expect(stored().entries.map((e: { text: string }) => e.text)).toEqual(['made after']) // sample gone, B's new task saved
    expect(reload).not.toHaveBeenCalled()
  })
})

describe('merge3 rules', () => {
  const j = (patch: Record<string, unknown>) => ({ ...emptyJournal(), ...patch })
  it('removed on one side, edited on the other: keeps the edit and reports it', () => {
    const e = (text: string) => ({ id: 'e1', text })
    const r = merge3(j({ entries: [e('a')] }), j({ entries: [] }), j({ entries: [e('b')] }))
    expect(r.value.entries).toEqual([e('b')])
    expect(r.conflicts).toHaveLength(1)
  })
  it('same field changed both sides: this tab wins and the other copy is kept', () => {
    const e = (text: string) => ({ id: 'e1', text })
    const r = merge3(j({ entries: [e('a')] }), j({ entries: [e('m')] }), j({ entries: [e('t')] }))
    expect(r.value.entries).toEqual([e('m'), { id: 'e1~theirs', text: 't' }])
  })
})
