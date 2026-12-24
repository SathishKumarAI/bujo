import { challengeRuleKey } from './lib/recordKeys'
import { restartFrom } from './lib/streak'
import { toggleHabitIn } from './lib/habitLink'
import { habitDoneOn } from './lib/stats'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  Birthday,
  Book,
  Challenge,
  CyclePoint,
  DevSession,
  TypingSession,
  DailyMetric,
  Entry,
  BodyMetric,
  Habit,
  JournalData,
  MonthlyMeta,
  Recurrence,
  Relapse,
  UrgeWin,
  Routine,
  Settings,
  Weather,
  Workout,
} from './lib/types'
import { useTabSync, sealsIdle } from './lib/tabSync'
import { load, uid, emptyJournal, migrate, hasEncrypted, readEncryptedRaw, clearEncrypted } from './lib/storage'
import { decryptString } from './lib/crypto'
import { sealBackup } from './lib/backupFile'
import { openDataKey, prepareRewrap, discardDataKey } from './lib/dataKey'
import { sealPhotos, releasePhotos } from './lib/imageStore'
import { sealConnections, releaseConnections } from './lib/import/connect'
import { setSyncPassphrase, resealForNewPasscode, unsealSyncPassphrase } from './lib/syncSecret'
import { LockScreen } from './components/LockScreen'
import { isOpenStatus, parseQuickCapture, parseTags } from './lib/bullets'
import { dayDiff, todayISO, prettyDay } from './lib/date'
import { bumpLapseDay } from './lib/lapse'
import { setActiveTheme } from './lib/colors'
import { generateRecurring } from './lib/recurrence'
import { DEMO_VERSION, generateDemoData } from './lib/demo'
import { notify } from './lib/notify'
import { defaultUnitFor } from './lib/addictionUnits'
import { mergeHabits as mergeHabitsIn } from './lib/habitMerge'
import { foldRepeats, repeatedTasks, TIDY_REPEATS_OFFER } from './lib/repeatedTasks'

// ── Reducer with undo/redo history ──────────────────────────────────────────

const HISTORY_CAP = 80
const COALESCE_MS = 900 // merge same-label edits (e.g. typing) into one undo step

interface HState {
  past: JournalData[]
  present: JournalData
  future: JournalData[]
  lastLabel?: string
  lastAt?: number
}

type Action =
  | { type: 'set'; data: JournalData; stamp?: boolean } // undoable replace; stamp=re-date (import)
  | { type: 'patch'; fn: (d: JournalData) => JournalData; label?: string; at?: number } // undoable mutate
  | { type: 'silent'; fn: (d: JournalData) => JournalData } // no history (mount-time)
  | { type: 'undo' }
  | { type: 'redo' }

function commit(state: HState, next: JournalData, label?: string, at = 0): HState {
  if (next === state.present) return state
  // Coalesce consecutive same-label edits within the window (one undo step).
  if (label && state.lastLabel === label && state.lastAt && at - state.lastAt < COALESCE_MS) {
    return { ...state, present: next, future: [], lastAt: at }
  }
  return { past: [...state.past, state.present].slice(-HISTORY_CAP), present: next, future: [], lastLabel: label, lastAt: at }
}

function reducer(state: HState, action: Action): HState {
  switch (action.type) {
    case 'set':
      // Sync-apply keeps the incoming stamp byte-stable (echo-guard). Import
      // re-stamps so a freshly restored backup wins over a stale remote.
      return commit(state, action.stamp ? { ...action.data, updatedAt: new Date().toISOString() } : action.data)
    case 'patch': {
      const next = action.fn(state.present)
      if (next === state.present) return state // no-op fn → don't bump updatedAt
      // Stamp genuine user edits only. 'set' (remote-apply/import) keeps the
      // incoming stamp byte-stable so the realtime echo-guard isn't tripped.
      const stamped = { ...next, updatedAt: new Date(action.at ?? Date.now()).toISOString() }
      return commit(state, stamped, action.label, action.at)
    }
    case 'silent':
      // Reset coalesce keys: a remote/mount-time apply must not let a later
      // user edit merge into a pre-silent undo step under a reused label.
      return { ...state, present: action.fn(state.present), lastLabel: undefined, lastAt: undefined }
    case 'undo': {
      if (!state.past.length) return state
      const prev = state.past[state.past.length - 1]
      return { past: state.past.slice(0, -1), present: prev, future: [state.present, ...state.future].slice(0, HISTORY_CAP) }
    }
    case 'redo': {
      if (!state.future.length) return state
      const next = state.future[0]
      return { past: [...state.past, state.present].slice(-HISTORY_CAP), present: next, future: state.future.slice(1) }
    }
  }
}

// ── Entry moves, shared by the one-entry and the bulk actions ───────────────

/** Real BuJo migration: mark the original ">" migrated and add a fresh open
 * copy on the target date, threaded back via originId. */
function migrateIn(d: JournalData, id: string, toDate: string): JournalData {
  const orig = d.entries.find((e) => e.id === id)
  if (!orig) return d
  // A MOVE, not a copy (Task 10: one task open on four days). When the day it
  // goes to already holds this task open, the old one is marked moved and
  // threaded to it, and no second copy is written.
  const there = d.entries.find((e) => e.id !== id && e.date === toDate && e.type === orig.type && !e.collection
    && isOpenStatus(e.status) && e.text.trim().toLowerCase() === orig.text.trim().toLowerCase())
  if (there) {
    const originId = orig.originId ?? orig.id
    return {
      ...d,
      entries: d.entries.map((e) => e.id === id ? { ...e, status: 'migrated' as const }
        : e.id === there.id && !e.originId && e.id !== originId ? { ...e, originId } : e),
    }
  }
  const copy: Entry = {
    ...orig,
    id: uid('e'),
    date: toDate,
    status: orig.status === 'started' ? 'started' : 'open', // begun work stays begun on its new day
    originId: orig.originId ?? orig.id,
    createdAt: todayISO(),
  }
  return {
    ...d,
    entries: [
      ...d.entries.map((e) => (e.id === id ? { ...e, status: 'migrated' as const } : e)),
      copy,
    ],
  }
}

function dropIn(d: JournalData, id: string): JournalData {
  return { ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, status: 'dropped' as const } : e)) }
}

/** Copies of one task, oldest first: all but the newest marked moved, threaded to the first. */
function foldIn(d: JournalData, ids: string[]): JournalData {
  const group = ids.map((id) => d.entries.find((e) => e.id === id)).filter((e): e is Entry => !!e)
  return group.length > 1 ? { ...d, entries: foldRepeats(d.entries, [group]) } : d
}

// ── Context shape ─────────────────────────────────────────────────────────────

interface Store {
  data: JournalData
  // entries
  addEntry: (date: string, raw: string, collection?: string) => void
  updateEntry: (id: string, patch: Partial<Entry>) => void
  cycleStatus: (id: string) => void
  toggleImportant: (id: string) => void
  deleteEntry: (id: string) => void
  /** Rename/merge a #tag across every entry (case-insensitive). */
  renameTag: (oldTag: string, newTag: string) => void
  migrateEntry: (id: string, toDate: string) => void
  dropEntry: (id: string) => void
  /** Many moves (`to` a date) and drops (`to` null) as ONE undo step, each
   * writing exactly what `migrateEntry` / `dropEntry` write. History keeps 80
   * steps, so a bulk decision must not spend one a task. A `fold` marks the
   * older copies of one task moved, threaded to the first, as the tidy step
   * does (`foldRepeats`), so a move never reads as a drop (COD-715). */
  applyDecisions: (list: ({ id: string; to: string | null } | { fold: string[] })[], message: string) => void
  bulkAddEvents: (events: { date: string; summary: string }[]) => number
  // daily metrics
  setMetric: (date: string, patch: Partial<DailyMetric>) => void
  // habits
  addHabit: (h: Omit<Habit, 'id' | 'startedOn'>) => void
  removeHabit: (id: string) => void
  renameHabit: (id: string, name: string) => void
  updateHabit: (id: string, patch: Partial<Habit>) => void
  toggleHabit: (date: string, habitId: string) => void
  setHabitValue: (date: string, habitId: string, value: number) => void
  setHabitNote: (date: string, habitId: string, text: string) => void
  toggleHabitSkip: (habitId: string, day: string) => void
  /** Move every record of one habit onto another and archive the first, with Undo. */
  mergeHabits: (fromId: string, intoId: string) => void
  /** Fold every repeated open task into its newest copy (`lib/repeatedTasks.ts`), with Undo. */
  tidyRepeats: () => void
  /** Never make this offer again (`settings.declinedOffers`). */
  declineOffer: (key: string) => void
  // workouts
  addWorkout: (w: Omit<Workout, 'id'>) => void
  updateWorkout: (id: string, patch: Partial<Workout>) => void
  removeWorkout: (id: string) => void
  // intermittent fasting
  startFast: () => void
  endFast: () => void
  removeFast: (id: string) => void
  // routines
  addRoutine: (r: Omit<Routine, 'id'>) => void
  removeRoutine: (id: string) => void
  // body metrics
  setBodyMetric: (date: string, patch: Partial<BodyMetric>) => void
  removeBodyMetric: (date: string) => void
  // progress photos
  addProgressPhoto: (p: Omit<import('./lib/types').ProgressPhoto, 'id'>) => void
  removeProgressPhoto: (id: string) => void
  // pickleball
  addPickleball: (p: Omit<import('./lib/types').PickleballSession, 'id'>) => void
  updatePickleball: (id: string, patch: Partial<import('./lib/types').PickleballSession>) => void
  removePickleball: (id: string) => void
  // friends / contacts
  addFriend: (f: Omit<import('./lib/types').Friend, 'id' | 'createdAt'>) => void
  updateFriend: (id: string, patch: Partial<import('./lib/types').Friend>) => void
  removeFriend: (id: string) => void
  // reading log
  addBook: (b: Omit<Book, 'id' | 'createdAt'>) => void
  updateBook: (id: string, patch: Partial<Book>) => void
  removeBook: (id: string) => void
  /** Append a dated "what I learned" reflection to a book. */
  addBookLearning: (id: string, text: string, date: string) => void
  removeBookLearning: (id: string, index: number) => void
  // read-later links
  addReadLink: (l: Omit<import('./lib/types').ReadLink, 'id' | 'createdAt'>) => void
  updateReadLink: (id: string, patch: Partial<import('./lib/types').ReadLink>) => void
  removeReadLink: (id: string) => void
  // pickleball leagues / tournaments
  addPickleEvent: (e: Omit<import('./lib/types').PickleballEvent, 'id'>) => void
  /** Rewrite a whole event: every field comes from the form, so a cleared field is cleared. */
  updatePickleEvent: (id: string, e: Omit<import('./lib/types').PickleballEvent, 'id'>) => void
  removePickleEvent: (id: string) => void
  // gratitude / memories
  setGratitude: (date: string, text: string) => void
  setMemory: (date: string, patch: Partial<{ text: string; photo?: string }>) => void
  // birthdays
  addBirthday: (b: Omit<Birthday, 'id'>) => void
  removeBirthday: (id: string) => void
  // monthly meta
  setMonthly: (ym: string, patch: Partial<MonthlyMeta>) => void
  // cycle
  setCycle: (date: string, patch: Partial<CyclePoint>) => void
  /** Take one day off the cycle log entirely, with an Undo toast. */
  removeCycleDay: (date: string) => void
  // nofap
  logRelapse: (r: Omit<Relapse, 'id'>) => void
  /** Correct a logged reset — its day, its reason, its note or its count. */
  updateRelapse: (id: string, patch: Partial<Omit<Relapse, 'id'>>) => void
  /** Take a reset off the record entirely, with undo — the main streak's, or
   *  `addictionId`'s (COD-518: a tracked addiction's slip had no way off). */
  removeRelapse: (id: string, addictionId?: string) => void
  resistUrge: (entry?: { trigger?: string; note?: string; intensity?: 1 | 2 | 3 | 4 | 5; technique?: 'surf' | 'delay' | 'halt' | 'reach-out'; halt?: ('hungry' | 'angry' | 'lonely' | 'tired')[]; addictionId?: string; stress?: 1 | 2 | 3 | 4 | 5; outcome?: 'resisted' | 'followed'; lonelyKind?: 'alone' | 'unseen' | 'no-one-close' | 'disconnected' | 'bored' }) => void
  removeUrge: (id: string) => void
  /** Correct a logged urge — what it was, the day, the intensity. */
  updateUrge: (id: string, patch: Partial<Omit<UrgeWin, 'id'>>) => void
  /**
   * One-tap "it happened today" with a count. `null` targets the primary
   * streak, otherwise an `AddictionStreak` id. `step` may be -1 to walk back an
   * over-tap; see `bumpLapseDay` for the one-row-per-day invariant.
   */
  logLapseDay: (addictionId: string | null, step?: number) => void
  addTriggerPlan: (p: Omit<import('./lib/types').TriggerPlan, 'id'>) => void
  removeTriggerPlan: (id: string) => void
  // per-addiction streaks (BUJO-199)
  addAddiction: (name: string) => void
  /** Change what an addiction's amounts are measured in. */
  setAddictionUnit: (id: string, unit: string) => void
  removeAddiction: (id: string) => void
  relapseAddiction: (id: string, r: Omit<Relapse, 'id'>) => void
  /** Set the per-day money cost of the primary streak (#123). */
  setStreakCost: (costPerDay: number | undefined) => void
  /** Set the per-day money cost of a tracked addiction (#123). */
  setAddictionCost: (id: string, costPerDay: number | undefined) => void
  /** Set the primary streak's quit-date commitment contract (#316). */
  setCommitment: (patch: { quitDate?: string; reason?: string }) => void
  // custom goals
  addCustomGoal: (g: Omit<import('./lib/types').CustomGoal, 'id' | 'createdAt'>) => void
  updateCustomGoal: (id: string, patch: Partial<import('./lib/types').CustomGoal>) => void
  removeCustomGoal: (id: string) => void
  // mindset focus
  addMindsetFocus: (principleId: string) => void
  setMindsetNote: (id: string, note: string) => void
  removeMindsetFocus: (id: string) => void
  /** Mark / unmark a principle as practised on a day (defaults to today). */
  toggleMindsetPractice: (principleId: string, date?: string) => void
  // challenges
  addChallenge: (c: Omit<Challenge, 'id'>) => void
  removeChallenge: (id: string) => void
  updateChallenge: (id: string, patch: Partial<Challenge>) => void
  toggleChallengeRule: (challengeId: string, day: string, ruleIndex: number) => void
  /** Record what a rule actually was on a day. Empty string clears it. */
  setChallengeRuleNote: (challengeId: string, day: string, ruleIndex: number, note: string) => void
  // dev sessions
  addDevSession: (s: Omit<DevSession, 'id'>) => void
  updateDevSession: (id: string, patch: Partial<DevSession>) => void
  removeDevSession: (id: string) => void
  addTypingSession: (s: Omit<TypingSession, 'id'>) => void
  removeTypingSession: (id: string) => void
  // recurrences
  addRecurrence: (r: Omit<Recurrence, 'id'>) => void
  updateRecurrence: (id: string, patch: Partial<Recurrence>) => void
  removeRecurrence: (id: string) => void
  // collections
  addCollection: (name: string, icon: string) => void
  removeCollection: (id: string) => void
  // weather
  setWeather: (date: string, w: Weather) => void
  // settings
  setSettings: (patch: Partial<Settings>) => void
  /** Append (or replace same-day) a dated DUPR rating in settings.duprLog. */
  logDupr: (date: string, rating: number) => void
  /** Edit the rating logged on `from`: it moves to `date` (replacing whatever `date` held — ask first). */
  updateDupr: (from: string, date: string, rating: number) => void
  removeDupr: (date: string) => void
  // bulk
  replaceAll: (data: JournalData, opts?: { stamp?: boolean }) => void
  // passcode / encryption
  /**
   * Resolves once photos and health tokens are re-sealed or released. Removing
   * the passcode REJECTS, and keeps it, if any photo or token cannot be
   * decrypted: a passcode is never dropped over data only it can open.
   */
  setPasscode: (passcode: string | null) => Promise<void>
  /** Seal backup JSON under the live passcode (DATA-6). Null when no passcode is set. */
  sealBackupText: ((json: string) => Promise<string>) | null
  /**
   * Store the cloud sync passphrase, sealed under the passcode when there is
   * one. Lives here because the store is the only thing that holds the live
   * passcode — handing it out to a card so the card can encrypt is how a
   * secret ends up in a component’s props and then in a devtools snapshot.
   */
  saveSyncPassphrase: (passphrase: string) => Promise<void>
  encrypted: boolean
  /**
   * Whether `pc` is the passcode this journal was opened with. False when no
   * passcode is set. Here for the same reason as `saveSyncPassphrase`: the
   * store is the only holder of the live passcode. Used by the Cycle cover.
   */
  checkPasscode: (pc: string) => boolean
  // history
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}

const Ctx = createContext<Store | null>(null)

// ── Provider ──────────────────────────────────────────────────────────────────

export function JournalProvider({ children }: { children: ReactNode }) {
  // If the journal is encrypted, start locked with an empty journal until unlock.
  const startsEncrypted = hasEncrypted()
  const [hist, dispatch] = useReducer(reducer, undefined, () => ({ past: [], present: startsEncrypted ? emptyJournal() : load(), future: [] }))
  const data = hist.present
  const [unlocked, setUnlocked] = useState(!startsEncrypted)
  const [encrypted, setEncrypted] = useState(startsEncrypted)
  const passcodeRef = useRef<string | null>(null)

  // Persist on every change, and merge in what other open tabs wrote. Never
  // writes while locked (would clobber the encrypted blob with empty).
  const mergeIn = useCallback((fn: (d: JournalData) => JournalData) => dispatch({ type: 'silent', fn }), [])
  const persist = useTabSync(data, unlocked, passcodeRef, mergeIn)

  // 'system' theme follows the live OS light/dark preference; the listener just
  // re-renders (setState in an event callback, not the effect body).
  const [systemLight, setSystemLight] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: light)').matches,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const on = () => setSystemLight(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const resolvedTheme = data.settings.theme === 'system' ? (systemLight ? 'latte' : 'mocha') : data.settings.theme
  // Select the chart palette synchronously during render so children render with
  // the new theme's colors (no post-render flash; charts need concrete colors).
  setActiveTheme(resolvedTheme)
  // Apply <html data-theme> — drives all CSS-var-based styling.
  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.dataset.theme = resolvedTheme
  }, [resolvedTheme])
  // Apply <html data-hand> — which side a workout card's counter sits on.
  const hand = data.settings.hand ?? 'right'
  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.dataset.hand = hand
  }, [hand])

  // Global text size → scale the rem root so all token-based text/spacing grows
  // or shrinks together. `--font-scale` lets figure/chart cards counter-scale
  // (`.fig-fixed`) so charts keep their natural geometry.
  useEffect(() => {
    const scale = data.settings.fontScale ?? 1
    const root = document.documentElement
    root.style.setProperty('--font-scale', String(scale))
    root.style.fontSize = scale === 1 ? '' : `${16 * scale}px`
  }, [data.settings.fontScale])

  // Optional accent override → drives every `--primary`/`bg-primary` use.
  useEffect(() => {
    const root = document.documentElement
    if (data.settings.accent) root.style.setProperty('--primary', `var(--color-${data.settings.accent})`)
    else root.style.removeProperty('--primary')
  }, [data.settings.accent, data.settings.theme])

  // Toggle realism body classes (paper texture + handwriting font).
  useEffect(() => {
    document.body.classList.toggle('paper', data.settings.paperMode)
    document.body.classList.toggle('handwriting', data.settings.handwriting)
  }, [data.settings.paperMode, data.settings.handwriting])

  // Materialise recurring tasks/events once on mount; "?demo=1" seeds sample
  // data into an empty journal (handy for sharing a live preview).
  useEffect(() => {
    const askedForDemo = typeof window !== 'undefined' && window.location.search.includes('demo')
    dispatch({
      type: 'silent',
      fn: (d) => {
        // `demoDisabled` is checked against the journal, not a module constant,
        // so the switch in Settings takes effect on the next load of a `?demo=1`
        // link without needing to strip the parameter from anything.
        const wantsDemo = askedForDemo && !d.settings.demoDisabled
        // Re-seed a STALE DEMO as well as an empty journal. The old condition
        // was `entries.length === 0`, so a demo journal created once was frozen
        // at whatever the seed looked like that day — every field added to the
        // seed afterwards was invisible, which reads as the feature being
        // broken rather than as the demo being old. Guarded twice: the URL must
        // ask for the demo, and the journal must already BE one.
        const staleDemo = d.settings.demoSeeded === true && d.settings.demoVersion !== DEMO_VERSION
        const next = wantsDemo && (d.entries.length === 0 || staleDemo)
          ? generateDemoData()
          : generateRecurring(d)
        if (next === d) return d
        // Materialised new recurring occurrences → stamp updatedAt so they survive
        // a sync against a stale remote (silent normally leaves the stamp alone).
        if (next.entries.length !== d.entries.length) return { ...next, updatedAt: new Date().toISOString() }
        return next
      },
    })
  }, [])

  const patch = useCallback(
    (fn: (d: JournalData) => JournalData, label?: string) =>
      dispatch({ type: 'patch', fn, label, at: Date.now() }),
    [],
  )

  /**
   * A delete, with the way back. Every `remove*` / `delete*` action routes
   * through here so deleting is recoverable without knowing ⌘Z exists — one
   * helper rather than a toast hand-written at each of the twenty-five call
   * sites, which is how the other twenty-four came to have none.
   *
   * ponytail: "Undo" pops the last *history* step, not a snapshot taken at
   * delete time. Delete something, edit something else, then click Undo and you
   * get the edit back rather than the deletion — the same ceiling ⌘Z already
   * has. Swap in a captured snapshot + `set` dispatch if that ever bites; it
   * costs correctness in the other direction (it would clobber the later edit).
   */
  const removeWithUndo = useCallback(
    (noun: string, fn: (d: JournalData) => JournalData) => {
      patch(fn)
      notify.undo(`${noun} deleted`, () => dispatch({ type: 'undo' }))
    },
    [patch],
  )

  /**
   * A save, check or move, with the way back: the non-delete half of
   * `removeWithUndo`. `message` is said as it happened ("Vegetables done");
   * pass null when the change is a no-op so nothing is announced.
   */
  const patchWithUndo = useCallback(
    (message: string | null, fn: (d: JournalData) => JournalData) => {
      patch(fn)
      if (message) notify.undo(message, () => dispatch({ type: 'undo' }))
    },
    [patch],
  )

  // Global undo/redo (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z or Ctrl+Y). Skip while a text
  // field is focused so the browser's native in-field undo keeps working.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' && e.key.toLowerCase() !== 'y') return
      const el = document.activeElement as HTMLElement | null
      const editing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (editing) return
      e.preventDefault()
      if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) dispatch({ type: 'redo' })
      else dispatch({ type: 'undo' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const store = useMemo<Store>(() => {
    return {
      data,

      addEntry: (date, raw, collection) => {
        const parsed = parseQuickCapture(raw)
        const kind = parsed.type === 'task' ? 'Task' : parsed.type === 'event' ? 'Event' : 'Note'
        patchWithUndo(parsed.text ? `${kind} added` : null, (d) => {
          const p = parseQuickCapture(raw)
          if (!p.text) return d
          const entry: Entry = { id: uid('e'), date, createdAt: todayISO(), collection, ...p }
          return { ...d, entries: [...d.entries, entry] }
        })
      },

      updateEntry: (id, up) =>
        patch((d) => ({
          ...d,
          entries: d.entries.map((e) =>
            e.id === id ? { ...e, ...up, tags: up.text ? parseTags(up.text) : e.tags } : e,
          ),
        }), `entry:${id}`),

      renameTag: (oldTag, newTag) =>
        patch((d) => {
          const from = oldTag.replace(/^#/, '').toLowerCase()
          const to = newTag.replace(/^#/, '').trim().toLowerCase()
          if (!from || !to || from === to) return d
          const re = new RegExp(`#${from}\\b`, 'gi')
          return {
            ...d,
            entries: d.entries.map((e) => {
              if (!e.tags.includes(from)) return e
              const text = e.text.replace(re, `#${to}`)
              return { ...e, text, tags: parseTags(text) }
            }),
          }
        }),

      cycleStatus: (id) => {
        const order = ['open', 'done', 'migrated', 'dropped'] as const
        const cur = data.entries.find((e) => e.id === id)
        const after = cur?.type === 'task' ? order[(order.indexOf((cur.status === 'started' ? 'open' : cur.status) as (typeof order)[number]) + 1) % order.length] : null
        patchWithUndo(after && (after === 'open' ? 'Task reopened' : `Task ${after}`), (d) => ({
          ...d,
          entries: d.entries.map((e) => {
            if (e.id !== id || e.type !== 'task') return e
            const order = ['open', 'done', 'migrated', 'dropped'] as const
            const next = order[(order.indexOf((e.status === 'started' ? 'open' : e.status) as (typeof order)[number]) + 1) % order.length]
            return { ...e, status: next }
          }),
        }))
      },

      toggleImportant: (id) =>
        patch((d) => ({
          ...d,
          entries: d.entries.map((e) => (e.id === id ? { ...e, important: !e.important } : e)),
        })),

      deleteEntry: (id) =>
        removeWithUndo('Entry', (d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) })),

      // Real BuJo migration: mark the original ">" migrated and create a fresh
      // open copy on the target date, threaded back via originId.
      migrateEntry: (id, toDate) =>
        patchWithUndo(data.entries.some((e) => e.id === id) ? `Moved to ${prettyDay(toDate)}` : null, (d) => migrateIn(d, id, toDate)),

      dropEntry: (id) => patchWithUndo('Task dropped', (d) => dropIn(d, id)),

      applyDecisions: (list, message) =>
        patchWithUndo(list.length ? message : null, (d) =>
          list.reduce((acc, x) => ('fold' in x ? foldIn(acc, x.fold)
            : x.to ? migrateIn(acc, x.id, x.to) : dropIn(acc, x.id)), d)),

      bulkAddEvents: (events) => {
        const existing = new Set(data.entries.map((e) => `${e.date}|${e.text}`))
        const candidates = events.filter((ev) => !existing.has(`${ev.date}|${ev.summary}`))
        if (!candidates.length) return 0
        // Authoritative dedupe happens INSIDE the reducer against the live `d`,
        // not the closed-over `data`, so a stale snapshot can't double-insert.
        patch((d) => {
          const have = new Set(d.entries.map((e) => `${e.date}|${e.text}`))
          const fresh: Entry[] = candidates
            .filter((ev) => !have.has(`${ev.date}|${ev.summary}`))
            .map((ev) => ({
              id: uid('e'), date: ev.date, type: 'event' as const, text: ev.summary,
              status: 'open' as const, important: false, memory: false, tags: [], createdAt: todayISO(),
            }))
          if (!fresh.length) return d
          return { ...d, entries: [...d.entries, ...fresh] }
        })
        return candidates.length
      },

      setMetric: (date, mp) =>
        patch((d) => {
          const exists = d.metrics.some((m) => m.date === date)
          const metrics = exists
            ? d.metrics.map((m) => (m.date === date ? { ...m, ...mp } : m))
            : [...d.metrics, { date, ...mp }]
          return { ...d, metrics }
        }, `metric:${date}`),

      addHabit: (h) =>
        patch((d) => ({
          ...d,
          // "Never miss twice" is on for a new habit you build (Task 7); a
          // caller that says otherwise wins. Existing habits are not changed.
          habits: [...d.habits, { id: uid('habit'), startedOn: todayISO(), ...(h.avoid ? {} : { grace: true }), ...h }],
        })),

      removeHabit: (id) =>
        removeWithUndo('Habit', (d) => ({ ...d, habits: d.habits.filter((h) => h.id !== id) })),

      renameHabit: (id, name) =>
        patch((d) => ({
          ...d,
          habits: d.habits.map((h) => (h.id === id ? { ...h, name } : h)),
        })),

      updateHabit: (id, hpatch) =>
        patch((d) => ({
          ...d,
          habits: d.habits.map((h) => (h.id === id ? { ...h, ...hpatch } : h)),
        })),

      setHabitValue: (date, habitId, value) =>
        patch((d) => {
          const day = { ...(d.habitValues?.[date] ?? {}) }
          if (value <= 0) delete day[habitId]
          else day[habitId] = value
          return { ...d, habitValues: { ...(d.habitValues ?? {}), [date]: day } }
        }),

      toggleHabit: (date, habitId) => {
        const h = data.habits.find((x) => x.id === habitId)
        const on = !(h ? habitDoneOn(data, h, date) : (data.habitLog[date] ?? []).includes(habitId))
        const said = h ? `${h.name} ${h.avoid ? (on ? 'logged' : 'unlogged') : on ? 'done' : 'unchecked'}` : null
        // Link-aware: a stamp from a workout or page is overruled, not ticked off.
        // The time-of-day stamp rule lives in `toggleHabitIn` beside the rest.
        patchWithUndo(said, (d) => toggleHabitIn(d, habitId, date))
      },

      setHabitNote: (date, habitId, text) =>
        patch((d) => {
          const day = { ...(d.habitNotes?.[date] ?? {}) }
          if (text.trim()) day[habitId] = text
          else delete day[habitId]
          return { ...d, habitNotes: { ...(d.habitNotes ?? {}), [date]: day } }
        }),

      mergeHabits: (fromId, intoId) => {
        const from = data.habits.find((h) => h.id === fromId)
        const into = data.habits.find((h) => h.id === intoId)
        patchWithUndo(from && into ? `${from.name} merged into ${into.name}` : null, (d) => mergeHabitsIn(d, fromId, intoId).data)
      },

      tidyRepeats: () => {
        const groups = repeatedTasks(data.entries)
        const n = groups.reduce((s, g) => s + g.length - 1, 0)
        patchWithUndo(n ? `${n} repeated ${n === 1 ? 'task' : 'tasks'} marked moved` : null, (d) => ({
          ...d,
          entries: foldRepeats(d.entries, repeatedTasks(d.entries)),
          settings: { ...d.settings, declinedOffers: [...new Set([...(d.settings.declinedOffers ?? []), TIDY_REPEATS_OFFER])] },
        }))
      },

      declineOffer: (key) =>
        patch((d) => (d.settings.declinedOffers?.includes(key) ? d : {
          ...d, settings: { ...d.settings, declinedOffers: [...(d.settings.declinedOffers ?? []), key] },
        })),

      toggleHabitSkip: (habitId, day) =>
        patch((d) => {
          const cur = d.habitSkips?.[habitId] ?? []
          const next = cur.includes(day) ? cur.filter((x) => x !== day) : [...cur, day]
          const skips = { ...(d.habitSkips ?? {}) }
          if (next.length === 0) delete skips[habitId]
          else skips[habitId] = next
          return { ...d, habitSkips: skips }
        }),

      addWorkout: (w) =>
        patch((d) => ({ ...d, workouts: [...d.workouts, { id: uid('w'), ...w }] })),

      updateWorkout: (id, wpatch) =>
        patch((d) => ({ ...d, workouts: d.workouts.map((w) => (w.id === id ? { ...w, ...wpatch } : w)) })),

      removeWorkout: (id) =>
        removeWithUndo('Workout', (d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id) })),

      startFast: () =>
        patch((d) => ({ ...d, settings: { ...d.settings, fastActiveStart: new Date().toISOString() } })),

      endFast: () =>
        patch((d) => {
          const start = d.settings.fastActiveStart
          if (!start) return d
          const fast = { id: uid('f'), start, end: new Date().toISOString() }
          return { ...d, fasts: [...(d.fasts ?? []), fast], settings: { ...d.settings, fastActiveStart: undefined } }
        }),

      removeFast: (id) =>
        removeWithUndo('Fast', (d) => ({ ...d, fasts: (d.fasts ?? []).filter((f) => f.id !== id) })),

      addRoutine: (r) =>
        patch((d) => ({ ...d, routines: [...d.routines, { id: uid('rt'), ...r }] })),

      removeRoutine: (id) =>
        removeWithUndo('Routine', (d) => ({ ...d, routines: d.routines.filter((r) => r.id !== id) })),

      setBodyMetric: (date, bp) =>
        patch((d) => {
          const exists = d.bodyMetrics.some((b) => b.date === date)
          const bodyMetrics = exists
            ? d.bodyMetrics.map((b) => (b.date === date ? { ...b, ...bp } : b))
            : [...d.bodyMetrics, { date, measurements: {}, ...bp }]
          return { ...d, bodyMetrics }
        }, `body:${date}`),

      removeBodyMetric: (date) =>
        removeWithUndo('Measurement', (d) => ({ ...d, bodyMetrics: d.bodyMetrics.filter((b) => b.date !== date) })),

      addProgressPhoto: (p) =>
        patch((d) => ({ ...d, progressPhotos: [...(d.progressPhotos ?? []), { id: uid('pp'), ...p }] })),

      removeProgressPhoto: (id) =>
        removeWithUndo('Photo', (d) => ({ ...d, progressPhotos: (d.progressPhotos ?? []).filter((p) => p.id !== id) })),

      addPickleball: (p) =>
        patch((d) => ({ ...d, pickleball: [...(d.pickleball ?? []), { id: uid('pk'), ...p }] })),

      updatePickleball: (id, ppatch) =>
        patch((d) => ({ ...d, pickleball: (d.pickleball ?? []).map((p) => (p.id === id ? { ...p, ...ppatch } : p)) }), `pk:${id}`),

      removePickleball: (id) =>
        removeWithUndo('Session', (d) => ({ ...d, pickleball: (d.pickleball ?? []).filter((p) => p.id !== id) })),

      addFriend: (f) =>
        patch((d) => ({ ...d, friends: [...(d.friends ?? []), { id: uid('fr'), createdAt: todayISO(), ...f }] })),

      updateFriend: (id, fpatch) =>
        patch((d) => ({ ...d, friends: (d.friends ?? []).map((f) => (f.id === id ? { ...f, ...fpatch } : f)) })),

      removeFriend: (id) =>
        removeWithUndo('Person', (d) => ({ ...d, friends: (d.friends ?? []).filter((f) => f.id !== id) })),

      addBook: (b) =>
        patch((d) => ({ ...d, books: [...(d.books ?? []), { id: uid('bk'), createdAt: todayISO(), ...b }] })),

      updateBook: (id, bpatch) =>
        patch((d) => ({ ...d, books: (d.books ?? []).map((b) => (b.id === id ? { ...b, ...bpatch, ...(bpatch.currentPage != null && bpatch.currentPage !== b.currentPage ? { pageOn: todayISO() } : {}) } : b)) }), `book:${id}`),

      removeBook: (id) =>
        removeWithUndo('Book', (d) => ({ ...d, books: (d.books ?? []).filter((b) => b.id !== id) })),

      addBookLearning: (id, text, date) =>
        patch((d) => ({
          ...d,
          books: (d.books ?? []).map((b) =>
            b.id === id ? { ...b, learnings: [...(b.learnings ?? []), { date, text }] } : b,
          ),
        })),

      removeBookLearning: (id, index) =>
        removeWithUndo('Note', (d) => ({
          ...d,
          books: (d.books ?? []).map((b) =>
            b.id === id ? { ...b, learnings: (b.learnings ?? []).filter((_, i) => i !== index) } : b,
          ),
        })),

      addReadLink: (l) =>
        patch((d) => ({ ...d, readLinks: [...(d.readLinks ?? []), { id: uid('rl'), createdAt: todayISO(), ...l }] })),

      updateReadLink: (id, lpatch) =>
        patch((d) => ({ ...d, readLinks: (d.readLinks ?? []).map((l) => (l.id === id ? { ...l, ...lpatch } : l)) })),

      removeReadLink: (id) =>
        removeWithUndo('Link', (d) => ({ ...d, readLinks: (d.readLinks ?? []).filter((l) => l.id !== id) })),

      addPickleEvent: (e) =>
        patch((d) => ({ ...d, pickleballEvents: [...(d.pickleballEvents ?? []), { id: uid('pke'), ...e }] })),

      updatePickleEvent: (id, e) =>
        patch((d) => ({ ...d, pickleballEvents: (d.pickleballEvents ?? []).map((x) => (x.id === id ? { id, ...e } : x)) })),

      removePickleEvent: (id) =>
        removeWithUndo('Event', (d) => ({ ...d, pickleballEvents: (d.pickleballEvents ?? []).filter((e) => e.id !== id) })),

      setGratitude: (date, text) =>
        patch((d) => {
          const exists = d.gratitude.some((g) => g.date === date)
          const gratitude = exists
            ? d.gratitude.map((g) => (g.date === date ? { ...g, text } : g))
            : [...d.gratitude, { date, text }]
          return { ...d, gratitude }
        }, `grat:${date}`),

      setMemory: (date, mpatch) =>
        patch((d) => {
          const exists = d.memories.some((m) => m.date === date)
          const memories = exists
            ? d.memories.map((m) => (m.date === date ? { ...m, ...mpatch } : m))
            : [...d.memories, { date, text: '', ...mpatch }]
          return { ...d, memories }
        }, `mem:${date}`),

      addBirthday: (b) =>
        patch((d) => ({ ...d, birthdays: [...d.birthdays, { id: uid('b'), ...b }] })),

      removeBirthday: (id) =>
        removeWithUndo('Birthday', (d) => ({ ...d, birthdays: d.birthdays.filter((b) => b.id !== id) })),

      setMonthly: (ym, mp) =>
        patch((d) => {
          const exists = d.monthly.some((m) => m.ym === ym)
          const monthly = exists
            ? d.monthly.map((m) => (m.ym === ym ? { ...m, ...mp } : m))
            : [...d.monthly, { ym, location: '', goals: '', photoCaption: '', ...mp }]
          return { ...d, monthly }
        }, `month:${ym}`),

      // KEPT IN DATE ORDER, because appending is how it stopped being in it.
      //
      // Correcting a day you logged last week, after logging today, used to
      // push last week's entry to the END of `data.cycle` — so the stored log
      // was in the order days were EDITED. `detectOvulation` sorts its own
      // input now, which is where the wrong ovulation date came from, but an
      // unsorted array is a trap set for the next reader (the CSV export, a
      // sync merge, anything that takes `cycle[0]` as the earliest day). One
      // sort at the only writer costs nothing a journal of a few hundred days
      // will notice and removes the whole class. Asserted in `store.test.tsx`.
      setCycle: (date, cp) =>
        patch((d) => {
          const exists = d.cycle.some((c) => c.date === date)
          const cycle = exists
            ? d.cycle.map((c) => (c.date === date ? { ...c, ...cp } : c))
            : [...d.cycle, { date, flags: [], ...cp }].sort((a, b) => a.date.localeCompare(b.date))
          return { ...d, cycle }
        }, `cyc:${date}`),

      removeCycleDay: (date) =>
        removeWithUndo('Day', (d) => ({ ...d, cycle: d.cycle.filter((c) => c.date !== date) })),

      logRelapse: (r) =>
        patch((d) => {
          const relapse: Relapse = { id: uid('r'), ...r }
          // Streak length just before reset becomes a candidate for "best".
          const len = Math.max(0, dayDiff(d.nofap.startedOn, r.date))
          return {
            ...d,
            nofap: {
              // `...d.nofap` first, and it is load-bearing. Without it this
              // builds a fresh Streak from three fields and silently drops the
              // other six: `urgeLog`, `urgesResisted`, `plans`, `addictions`,
              // `costPerDay` and `commitment`. Relapsing wiped every resisted
              // urge ever logged, every if-then trigger plan, every
              // independently-tracked addiction with its own streak and best,
              // and the quit-date contract — at the exact moment a user is
              // least able to afford losing them. Every other writer in this
              // file spreads; `resistUrge` directly below is the pattern.
              //
              // A relapse resets THIS streak. It is not a factory reset.
              ...d.nofap,
              startedOn: r.date,
              best: Math.max(d.nofap.best, len),
              relapses: [...d.nofap.relapses, relapse],
            },
          }
        }),

      /*
        CORRECTING AND REMOVING A RESET — `USER-CONTROL.md` rule 1, which this
        page failed on its most consequential record: a reset logged by mistake
        could not be taken back at any price, and a wrong reason could not be
        fixed. `logRelapse` has existed since the page did; neither of these
        had ever been written.

        **`startedOn` is derived, not stored independently.** `logRelapse` sets
        it to the reset's date, so editing or deleting the LATEST reset has to
        move it back or the streak counts from a day that no longer has a reset
        on it — which is the silent-divergence case `USER-CONTROL.md` describes
        as "an edit rewrites EVERY stored shape, not the one the list renders".
        `restartFrom` is that one rule, written once and used by both.
      */
      updateRelapse: (id, p) =>
        patch((d) => {
          const relapses = d.nofap.relapses.map((r) => (r.id === id ? { ...r, ...p } : r))
          return { ...d, nofap: { ...d.nofap, relapses, startedOn: restartFrom(d.nofap, relapses) } }
        }),

      removeRelapse: (id, addictionId) =>
        removeWithUndo('Reset', (d) => {
          // Same rule for either stream: drop the row, then `restartFrom` moves
          // the streak's start back to the reset before it.
          const drop = <T extends { startedOn: string; firstStartedOn?: string; relapses: Relapse[] }>(s: T): T => {
            const relapses = s.relapses.filter((r) => r.id !== id)
            return { ...s, relapses, startedOn: restartFrom(s, relapses) }
          }
          return addictionId == null
            ? { ...d, nofap: drop(d.nofap) }
            : { ...d, nofap: { ...d.nofap, addictions: (d.nofap.addictions ?? []).map((a) => (a.id === addictionId ? drop(a) : a)) } }
        }),

      /**
       * One-tap "it happened today", with a quantity — `null` for the primary
       * streak, an addiction id for one of the tracked ones.
       *
       * All of the invariant lives in `bumpLapseDay`: one row per streak per
       * day, the streak reset once on the first tap, `count` incremented after
       * that. No coalesce key, so ⌘Z steps back one tap at a time — which is
       * the undo a fat-finger on a counter actually wants.
       */
      logLapseDay: (addictionId, step = 1) =>
        patch((d) => {
          const date = todayISO()
          const bump = <T extends { startedOn: string; best: number; relapses: Relapse[] }>(s: T) =>
            bumpLapseDay(s, date, step, () => uid('r'))
          return addictionId == null
            ? { ...d, nofap: bump(d.nofap) }
            : {
              ...d,
              nofap: {
                ...d.nofap,
                addictions: (d.nofap.addictions ?? []).map((a) => (a.id === addictionId ? bump(a) : a)),
              },
            }
        }),

      resistUrge: (entry) =>
        patch((d) => ({
          ...d,
          nofap: {
            ...d.nofap,
            urgeLog: [...(d.nofap.urgeLog ?? []), {
              id: uid('u'), date: todayISO(), at: new Date().toISOString(),
              trigger: entry?.trigger?.trim() || undefined, note: entry?.note?.trim() || undefined,
              intensity: entry?.intensity, technique: entry?.technique,
              halt: entry?.halt?.length ? entry.halt : undefined,
              // WHICH addiction, so the ledger can attribute it. Undefined
              // stays valid: an urge logged with nothing selected counts in the
              // totals and is reported as `unattributed` rather than dropped.
              addictionId: entry?.addictionId || undefined,
              stress: entry?.stress,
              // Absent means resisted — every row written before this field
              // existed was a win, because that is all the button did.
              outcome: entry?.outcome === 'followed' ? 'followed' : undefined,
              // Only meaningful alongside `lonely`; dropped otherwise so a
              // stale pick from a previous entry cannot survive into a row
              // that never claimed to be lonely at all.
              lonelyKind: entry?.halt?.includes('lonely') ? entry.lonelyKind : undefined,
            }],
          },
        })),

      /*
        CORRECTING AN URGE. The list's only affordance was a `×` that deleted
        on the first click — word for word the failure `USER-CONTROL.md` was
        written after, still sitting on the record of someone's hardest
        moments. Unlike a reset, an urge touches no derived streak: it feeds
        the tallies and the hour histogram, and both recompute from the log.
      */
      updateUrge: (id, p) =>
        patch((d) => ({
          ...d,
          nofap: {
            ...d.nofap,
            urgeLog: (d.nofap.urgeLog ?? []).map((u) => (u.id === id ? { ...u, ...p } : u)),
          },
        })),

      removeUrge: (id) =>
        removeWithUndo('Urge', (d) => ({ ...d, nofap: { ...d.nofap, urgeLog: (d.nofap.urgeLog ?? []).filter((u) => u.id !== id) } })),

      addTriggerPlan: (p) =>
        patch((d) => ({ ...d, nofap: { ...d.nofap, plans: [...(d.nofap.plans ?? []), { id: uid('tp'), ...p }] } })),

      removeTriggerPlan: (id) =>
        removeWithUndo('Trigger plan', (d) => ({ ...d, nofap: { ...d.nofap, plans: (d.nofap.plans ?? []).filter((p) => p.id !== id) } })),

      addAddiction: (name) =>
        patch((d) => {
          const n = name.trim()
          if (!n || (d.nofap.addictions ?? []).some((a) => a.name.toLowerCase() === n.toLowerCase())) return d
          // A preset name brings its own unit — cigarettes for Nicotine,
          // minutes for Doomscrolling — because counting "sessions" of
          // scrolling measures nothing. An unrecognised name gets `times`,
          // which is never wrong, only less specific.
          return { ...d, nofap: { ...d.nofap, addictions: [...(d.nofap.addictions ?? []), { id: uid('ad'), name: n, startedOn: todayISO(), best: 0, relapses: [], unit: defaultUnitFor(n) }] } }
        }),

      setAddictionUnit: (id, unit) =>
        patch((d) => ({
          ...d,
          nofap: {
            ...d.nofap,
            addictions: (d.nofap.addictions ?? []).map((a) => (a.id === id ? { ...a, unit } : a)),
          },
        })),

      removeAddiction: (id) =>
        removeWithUndo('Addiction', (d) => ({ ...d, nofap: { ...d.nofap, addictions: (d.nofap.addictions ?? []).filter((a) => a.id !== id) } })),

      relapseAddiction: (id, r) =>
        patch((d) => ({
          ...d,
          nofap: {
            ...d.nofap,
            addictions: (d.nofap.addictions ?? []).map((a) => {
              if (a.id !== id) return a
              const len = Math.max(0, dayDiff(a.startedOn, r.date)) // streak length just before reset
              return { ...a, startedOn: r.date, best: Math.max(a.best, len), relapses: [...a.relapses, { id: uid('r'), ...r }] }
            }),
          },
        })),

      setStreakCost: (costPerDay) =>
        patch((d) => ({ ...d, nofap: { ...d.nofap, costPerDay: costPerDay && costPerDay > 0 ? costPerDay : undefined } }), 'streakCost'),

      setAddictionCost: (id, costPerDay) =>
        patch((d) => ({
          ...d,
          nofap: {
            ...d.nofap,
            addictions: (d.nofap.addictions ?? []).map((a) =>
              a.id === id ? { ...a, costPerDay: costPerDay && costPerDay > 0 ? costPerDay : undefined } : a,
            ),
          },
        }), `addictionCost:${id}`),

      setCommitment: (cp) =>
        patch((d) => {
          const next = { ...(d.nofap.commitment ?? {}), ...cp }
          // Trim empties so a cleared field doesn't linger as "".
          const quitDate = next.quitDate?.trim() || undefined
          const reason = next.reason?.trim() || undefined
          const commitment = quitDate || reason ? { quitDate, reason } : undefined
          return { ...d, nofap: { ...d.nofap, commitment } }
        }, 'commitment'),

      addCustomGoal: (g) =>
        patch((d) => ({ ...d, customGoals: [...(d.customGoals ?? []), { id: uid('cg'), createdAt: todayISO(), ...g }] })),

      updateCustomGoal: (id, gpatch) =>
        patch((d) => ({ ...d, customGoals: (d.customGoals ?? []).map((g) => (g.id === id ? { ...g, ...gpatch } : g)) }), `cgoal:${id}`),

      removeCustomGoal: (id) =>
        removeWithUndo('Goal', (d) => ({ ...d, customGoals: (d.customGoals ?? []).filter((g) => g.id !== id) })),

      addMindsetFocus: (principleId) =>
        patch((d) => {
          if ((d.mindsetFocus ?? []).some((m) => m.principleId === principleId)) return d // no dupes
          return { ...d, mindsetFocus: [...(d.mindsetFocus ?? []), { id: uid('mf'), principleId, createdAt: todayISO() }] }
        }),

      setMindsetNote: (id, note) =>
        patch((d) => ({ ...d, mindsetFocus: (d.mindsetFocus ?? []).map((m) => (m.id === id ? { ...m, note: note.trim() || undefined } : m)) }), `mind:${id}`),

      removeMindsetFocus: (id) =>
        removeWithUndo('Focus', (d) => ({ ...d, mindsetFocus: (d.mindsetFocus ?? []).filter((m) => m.id !== id) })),

      toggleMindsetPractice: (principleId, date = todayISO()) =>
        patch((d) => {
          const log = d.mindsetPractice ?? {}
          const days = log[principleId] ?? []
          const next = days.includes(date) ? days.filter((x) => x !== date) : [...days, date].sort()
          // An emptied list is dropped rather than left as `[]`: the journal is
          // serialised whole, and a key per principle you once tried and never
          // marked is noise every sync carries forever.
          const rest = { ...log }
          if (next.length) rest[principleId] = next
          else delete rest[principleId]
          return { ...d, mindsetPractice: rest }
        }),

      addChallenge: (c) =>
        patch((d) => ({ ...d, challenges: [...(d.challenges ?? []), { id: uid('chal'), ...c }] })),

      removeChallenge: (id) =>
        removeWithUndo('Challenge', (d) => {
          const log = { ...(d.challengeLog ?? {}) }
          delete log[id]
          return { ...d, challenges: (d.challenges ?? []).filter((c) => c.id !== id), challengeLog: log }
        }),

      updateChallenge: (id, cpatch) =>
        patch((d) => ({
          ...d,
          challenges: (d.challenges ?? []).map((c) => (c.id === id ? { ...c, ...cpatch } : c)),
        })),

      toggleChallengeRule: (challengeId, day, ruleIndex) =>
        patch((d) => {
          const byDay = { ...(d.challengeLog?.[challengeId] ?? {}) }
          const cur = byDay[day] ?? []
          byDay[day] = cur.includes(ruleIndex) ? cur.filter((i) => i !== ruleIndex) : [...cur, ruleIndex]
          if (byDay[day].length === 0) delete byDay[day]
          return { ...d, challengeLog: { ...(d.challengeLog ?? {}), [challengeId]: byDay } }
        }),

      setChallengeRuleNote: (challengeId, day, ruleIndex, note) =>
        patch((d) => {
          const next = { ...(d.challengeNotes ?? {}) }
          const key = challengeRuleKey(challengeId, day, ruleIndex)
          const text = note.trim()
          // Delete rather than store an empty string. An empty note is the
          // absence of a note, and keeping `""` would make every untouched
          // rule a row in the journal and in every sync payload.
          if (text) next[key] = text
          else delete next[key]
          return { ...d, challengeNotes: next }
        }),

      addDevSession: (s) =>
        patch((d) => ({ ...d, devSessions: [...(d.devSessions ?? []), { id: uid('dev'), ...s }] })),

      updateDevSession: (id, spatch) =>
        patch((d) => ({ ...d, devSessions: (d.devSessions ?? []).map((s) => (s.id === id ? { ...s, ...spatch } : s)) })),

      removeDevSession: (id) =>
        removeWithUndo('Session', (d) => ({ ...d, devSessions: (d.devSessions ?? []).filter((s) => s.id !== id) })),

      addTypingSession: (s) =>
        patch((d) => ({ ...d, typingSessions: [...(d.typingSessions ?? []), { id: uid('typ'), ...s }] })),

      removeTypingSession: (id) =>
        removeWithUndo('Session', (d) => ({ ...d, typingSessions: (d.typingSessions ?? []).filter((s) => s.id !== id) })),

      addRecurrence: (r) =>
        patch((d) => generateRecurring({ ...d, recurrences: [...d.recurrences, { id: uid('rec'), ...r }] })),

      // Edit a rule and propagate text/type/important to its FUTURE open
      // instances (single source of truth across the rule and its occurrences).
      updateRecurrence: (id, rpatch) =>
        patch((d) => {
          const t = todayISO()
          return {
            ...d,
            recurrences: d.recurrences.map((r) => (r.id === id ? { ...r, ...rpatch } : r)),
            entries: d.entries.map((e) =>
              e.recurringId === id && e.status === 'open' && e.date >= t
                ? {
                    ...e,
                    ...(rpatch.text != null ? { text: rpatch.text } : {}),
                    ...(rpatch.type != null ? { type: rpatch.type } : {}),
                    ...(rpatch.important != null ? { important: rpatch.important } : {}),
                  }
                : e,
            ),
          }
        }),

      // Removing a rule also clears its not-yet-done future instances; past and
      // completed occurrences stay as history.
      removeRecurrence: (id) =>
        removeWithUndo('Recurrence', (d) => {
          const t = todayISO()
          return {
            ...d,
            recurrences: d.recurrences.filter((r) => r.id !== id),
            entries: d.entries.filter((e) => !(e.recurringId === id && e.status === 'open' && e.date >= t)),
          }
        }),

      addCollection: (name, icon) =>
        patch((d) => ({
          ...d,
          collections: [...d.collections, { id: uid('col'), name, icon, createdAt: todayISO() }],
        })),

      removeCollection: (id) =>
        removeWithUndo('Collection', (d) => ({
          ...d,
          collections: d.collections.filter((c) => c.id !== id),
          entries: d.entries.filter((e) => e.collection !== id),
        })),

      setWeather: (date, w) =>
        patch((d) => {
          const exists = d.metrics.some((m) => m.date === date)
          const metrics = exists
            ? d.metrics.map((m) => (m.date === date ? { ...m, weather: w } : m))
            : [...d.metrics, { date, weather: w }]
          return { ...d, metrics }
        }),

      setSettings: (sp) =>
        patch((d) => ({ ...d, settings: { ...d.settings, ...sp } }), 'settings'),

      logDupr: (date, rating) =>
        patch((d) => {
          const log = (d.settings.duprLog ?? []).filter((e) => e.date !== date)
          const next = [...log, { date, rating }].sort((a, b) => (a.date < b.date ? -1 : 1))
          return { ...d, settings: { ...d.settings, duprLog: next } }
        }),

      updateDupr: (from, date, rating) =>
        patch((d) => {
          const log = (d.settings.duprLog ?? []).filter((e) => e.date !== from && e.date !== date)
          const next = [...log, { date, rating }].sort((a, b) => (a.date < b.date ? -1 : 1))
          return { ...d, settings: { ...d.settings, duprLog: next } }
        }),

      removeDupr: (date) =>
        removeWithUndo('Rating', (d) => ({ ...d, settings: { ...d.settings, duprLog: (d.settings.duprLog ?? []).filter((e) => e.date !== date) } })),

      replaceAll: (next, opts) => dispatch({ type: 'set', data: next, stamp: opts?.stamp }),

      // Enable (passcode string) → encrypt + drop plaintext. Disable (null) →
      // write plaintext + drop the encrypted blob. Data in memory is untouched.
      setPasscode: async (pc) => {
        const was = passcodeRef.current
        if (pc == null) {
          // Decrypt photos and tokens FIRST. A throw leaves the passcode on.
          if (was) { await releasePhotos(); await releaseConnections(); discardDataKey() }
        } else if (was && pc !== was) {
          // CHANGE (`dataKey.ts` has the order). Photos and tokens stay sealed
          // under the data key; only its wrap and the journal blob move, and
          // either passcode opens everything at every stop between the writes.
          await sealsIdle() // a journal write still sealing under the OLD passcode must land first
          const rewrap = await prepareRewrap(pc) // verified in memory, nothing written yet
          rewrap.overlap() // 1. the key opens with either passcode
          passcodeRef.current = pc
          persist(data, true) // 2. the journal blob under the new passcode (the one flip)
          let flipped = false
          for (let i = 0; i < 3 && !flipped; i++) {
            await sealsIdle()
            const blob = readEncryptedRaw()
            flipped = !!blob && await decryptString(blob, pc).then(() => true, () => false)
          }
          if (!flipped) {
            // The journal did not move: keep the old passcode, drop the new wrap, say so.
            passcodeRef.current = was
            rewrap.abort()
            throw new Error('The journal could not be re-sealed under the new passcode.')
          }
          rewrap.finish() // 3. drop the old wrap
        }
        passcodeRef.current = pc
        // An existing auto-sync key was written in plaintext under the old
        // setting. Setting a passcode has to re-seal it and clearing one has
        // to unseal it, or this fix only ever protects new users.
        void resealForNewPasscode(pc)
        if (!pc) clearEncrypted()
        persist(data, true) // seals or unseals, and updates this tab's base and the revision
        setEncrypted(pc != null)
        if (pc && !was) {
          // Seal what is already on the device (DATA-1, DATA-2). Idempotent;
          // the next unlock repeats it if this stops part way.
          await openDataKey(pc)
          await sealConnections()
          void sealPhotos().catch((e) => console.error('bujo: could not seal photos', e))
        }
      },
      sealBackupText: encrypted ? (json) => {
        const pc = passcodeRef.current
        return pc ? sealBackup(json, pc) : Promise.reject(new Error('No passcode is set.'))
      } : null,

      saveSyncPassphrase: (passphrase) => setSyncPassphrase(passphrase, passcodeRef.current),
      encrypted,
      checkPasscode: (pc) => passcodeRef.current != null && pc === passcodeRef.current,

      undo: () => dispatch({ type: 'undo' }),
      redo: () => dispatch({ type: 'redo' }),
      canUndo: hist.past.length > 0,
      canRedo: hist.future.length > 0,
    }
  }, [data, patch, removeWithUndo, patchWithUndo, hist.past.length, hist.future.length, encrypted, persist])

  // Decrypt + hydrate on unlock. Throws on a wrong passcode (data never wiped).
  async function unlock(pc: string) {
    const blob = readEncryptedRaw()
    // No encrypted blob despite a locked start = inconsistent state. Recover any
    // plaintext journal instead of unlocking onto the empty mount journal, which
    // would persist blank over real data on the next save effect.
    if (!blob) { dispatch({ type: 'silent', fn: () => load() }); setUnlocked(true); return }
    const json = await decryptString(blob, pc) // throws → LockScreen shows error
    const decrypted = migrate(JSON.parse(json))
    passcodeRef.current = pc
    // Recover the sealed auto-sync passphrase into memory for this
    // session. Before the journal is unlocked there is deliberately no
    // way to reach it, which is the whole point of COD-228.
    await unsealSyncPassphrase(pc)
    // Photos and health tokens (DATA-1, DATA-2): open the sealed ones, and seal
    // any still plain from before the passcode. A failure here must not lock
    // the person out of a journal that decrypted fine.
    try {
      await openDataKey(pc)
      await sealConnections()
      void sealPhotos().catch((e) => console.error('bujo: could not seal photos', e))
    } catch (e) { console.error('bujo: could not open the data key', e) }
    setEncrypted(true)
    dispatch({ type: 'silent', fn: () => decrypted })
    setUnlocked(true)
  }

  if (!unlocked) return <LockScreen onUnlock={unlock} />

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

// Hook co-located with its provider by design; splitting would ripple imports
// across every view. Fast-refresh only affects dev HMR, not runtime.
// eslint-disable-next-line react-refresh/only-export-components
export function useJournal(): Store {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useJournal must be used inside <JournalProvider>')
  return ctx
}
