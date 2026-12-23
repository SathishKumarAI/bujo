import { useEffect, useMemo, useState } from 'react'
import { useJournal } from '../store'
import { useFocusTrap } from '../lib/useFocusTrap'
import { generateDemoData } from '../lib/demo'
import { todayISO, prettyDay } from '../lib/date'
import { THEMES, themeLabel } from '../lib/themes'
import { parseCapture, captureProblem, type CaptureResult } from '../lib/capture'
import { landingForCapture } from '../lib/captureLanding'
import { searchJournal, searchLeads, MIN_QUERY } from '../lib/journalSearch'
import { useSpeechInput } from '../lib/speech'
import { useConfirm } from './ConfirmDialog'
import { useCursor } from './shell/cursor'
import { useCaptureReceipt } from './CaptureReceipt'
import { describeCapture, useCaptureCommit } from './useCaptureCommit'
import { downloadBackup } from './settings/download'
import { Button } from './ui/button'
import { OPEN_QUICK_ADD, OPEN_RELAY } from '../lib/panelEvents'
import { isViewShown } from '../lib/trackChoices'
import type { ViewId } from './shell/viewChrome'

export interface Command {
  id: string
  label: string
  hint?: string
  /** Other words that find this row, such as the label it had before. */
  keywords?: string[]
  run: () => void
}


const TRY: readonly (readonly [string, string, ViewId])[] = [
  ['ran 5k in 28 minutes', 'Cardio', 'fitness'],
  ['mood 7', 'Check-in', 'today-checkin'],
  ['had poha', 'Nutrition', 'nutrition'],
  ['call mom Friday', 'Task', 'today-tasks'],
]

/**
 * SEARCH OR ADD: one box for finding, saving and jumping (⌘K, Ctrl+K, `n`).
 *
 * Phase 1 change 3 of the cadence handoff. While you type it shows what a
 * sentence WILL save and where (`lib/capture.ts` reads it, `useCaptureCommit`
 * writes it, the same pair Quick add uses), and nothing is saved until Save or
 * Enter. A sentence that reads as nothing structured ("push") leads with what
 * it finds instead (`lib/journalSearch.ts`). Every older command (go to a
 * page, theme, export, demo, undo) is still here, below.
 *
 * Owns: the field, the preview, the row list and the keys. Does not own
 * parsing, saving, matching or the shell's buttons that open it.
 */
export function CommandPalette({
  onNavigate,
  navItems,
  open,
  onOpenChange,
}: {
  onNavigate: (id: string) => void
  navItems: { id: string; label: string }[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, setSettings, replaceAll, undo, redo, canUndo, canRedo, addEntry } = useJournal()
  const { day, setDay } = useCursor()
  const { ctx, commit } = useCaptureCommit(day)
  const receipt = useCaptureReceipt()
  const confirm = useConfirm()
  const setOpen = onOpenChange
  const [q, setQ] = useState('')
  // -1 is the preview card (Enter saves); 0… are the rows under it.
  const [active, setActive] = useState(0)
  const [searching, setSearching] = useState(false)
  const trap = useFocusTrap<HTMLDivElement>(open)
  const speech = useSpeechInput((t) => setQ((v) => (v ? `${v} ${t}` : t)))

  // Global hotkey.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // ⌘K / Ctrl-K and ⌘P / Ctrl-P both open the same panel.
      const k = e.key.toLowerCase()
      if ((e.metaKey || e.ctrlKey) && (k === 'k' || k === 'p')) {
        e.preventDefault()
        onOpenChange(!open)
      } else if (e.key === 'Escape') {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  // Reset on open, during render (the "adjust state on a prop change" pattern):
  // an effect would render once with the stale query visible.
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setQ('')
      setActive(0)
      setSearching(false)
    }
  }

  const commands: Command[] = useMemo(() => {
    const nav: Command[] = navItems.map((n) => ({
      id: `go-${n.id}`, label: `Go to ${n.label}`, hint: 'page', run: () => onNavigate(n.id),
    }))
    const actions: Command[] = [
      { id: 'quick', label: 'Quick add with templates and field editor', hint: 'add', run: () => window.dispatchEvent(new Event(OPEN_QUICK_ADD)) },
      { id: 'relay', label: 'Ask Relay: say several things at once', hint: 'voice', run: () => window.dispatchEvent(new Event(OPEN_RELAY)) },
      ...(canUndo ? [{ id: 'undo', label: 'Undo last change', hint: 'history', run: undo }] : []),
      ...(canRedo ? [{ id: 'redo', label: 'Redo', hint: 'history', run: redo }] : []),
      ...THEMES.filter((t) => t.value !== data.settings.theme).map((t) => ({
        id: `theme-${t.value}`, label: `Theme: ${themeLabel(t)}`, hint: 'theme', run: () => setSettings({ theme: t.value }),
      })),
      { id: 'paper', label: `${data.settings.paperMode ? 'Disable' : 'Enable'} paper texture`, hint: 'action', run: () => setSettings({ paperMode: !data.settings.paperMode }) },
      { id: 'hand', label: `${data.settings.handwriting ? 'Disable' : 'Enable'} handwriting font`, hint: 'action', run: () => setSettings({ handwriting: !data.settings.handwriting }) },
      // The one export path (`downloadBackup`): this used to hand-write its own
      // and skipped stripping sync secrets and inlining photos.
      { id: 'export', label: 'Save a copy', hint: 'action', keywords: ['export json', 'backup'], run: async () => { await downloadBackup(data); setSettings({ lastBackup: todayISO() }) } },
      { id: 'demo', label: 'Load demo data', hint: 'action', run: async () => { if (data.entries.length === 0 || await confirm({
        title: 'Replace your journal with demo data?',
        description: 'Your current entries are overwritten by about 30 days of sample data.',
        confirmLabel: 'Load demo data', destructive: true,
      })) replaceAll(generateDemoData()) } },
    ]
    return [...nav, ...actions]
  }, [data, navItems, onNavigate, setSettings, replaceAll, undo, redo, canUndo, canRedo, confirm])

  if (!open) return null

  const text = q.trim()
  // Settings › What to track: a page that is off is not found, not offered
  // as a place to save, and not suggested (`isViewShown`).
  const shown = (v: ViewId) => isViewShown(v, data.settings)
  const canTask = shown('today-tasks')
  const read = text ? parseCapture(text, ctx) : null
  // A mood or sleep line is the Check-in's, though it lands on Tracking.
  const parsed: CaptureResult | null = read && shown(read.kind === 'metric' ? 'today-checkin' : landingForCapture(read).view) ? read : null
  const hits = searchJournal(data, text).filter((h) => shown(h.view))
  const lower = text.toLowerCase()
  const matching = commands.filter((c) => !text || [c.label, ...(c.keywords ?? [])].some((w) => w.toLowerCase().includes(lower)))
  // "theme: mocha" runs the command and "push" finds; a sentence saves.
  const lead = parsed && !searching && !searchLeads(text, parsed.kind === 'bullet', hits.length, matching.length) ? parsed : null
  const problem = lead ? captureProblem(lead) : null
  const landing = lead ? landingForCapture(lead) : null
  const when = day === todayISO() ? 'today' : prettyDay(day)

  function save(r: CaptureResult) {
    if (captureProblem(r)) return
    commit(r)
    receipt.fromCapture(r)
    setOpen(false)
  }
  const asTask = () => { addEntry(day, `t ${text}`); setOpen(false) }

  const rows: Command[] = []
  if (lead) {
    if (canTask) rows.push({ id: 'task', label: 'Add as a task', hint: when, run: asTask })
    if (text.length >= MIN_QUERY) rows.push({ id: 'search', label: 'Search entries', hint: `“${text}”`, run: () => { setSearching(true); setActive(0) } })
  } else if (text) {
    for (const h of hits) rows.push({ id: h.id, label: h.label, hint: h.hint, run: () => { if (h.day) setDay(h.day); onNavigate(h.view) } })
    if (searching && hits.length === 0) rows.push({ id: 'none', label: `Nothing found for “${text}”`, run: () => {} })
    if (canTask) rows.push({ id: 'task', label: `Add “${text}” as a task`, hint: when, run: asTask })
  }
  // Commands first when they are what was typed, so Enter runs the command.
  if (!lead && matching.length && text) rows.unshift(...matching)
  else rows.push(...matching)

  const first = lead ? -1 : 0
  const cur = Math.max(first, Math.min(active, rows.length - 1))
  const run = (c: Command) => { c.run(); if (c.id !== 'search' && c.id !== 'none') setOpen(false) }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-crust/60 p-4 pt-[10vh]"
      onClick={() => setOpen(false)}
    >
      <div
        ref={trap}
        className="card-3d w-full max-w-lg overflow-hidden rounded-card border border-line-strong bg-ink-1"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Search or add"
      >
        <div className="flex items-center gap-2 border-b border-line p-3">
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(-1); setSearching(false) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(cur + 1, rows.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(cur - 1, first)) }
              else if (e.key === 'Enter') {
                e.preventDefault()
                if (cur === -1 && lead) save(lead)
                else if (rows[cur]) run(rows[cur])
              }
            }}
            placeholder="Say it in your own words"
            aria-label="Search or add"
            className="min-h-11 min-w-0 flex-1 rounded-control bg-ink-2 px-3 text-body text-fg-1 placeholder:text-fg-2 focus:outline-none"
          />
          {speech.supported && (
            <Button size="lg" aria-pressed={speech.listening} onClick={() => (speech.listening ? speech.stop() : speech.start())}>
              {speech.listening ? 'Stop' : 'Speak'}
            </Button>
          )}
        </div>

        {!text && (
          <div className="px-4 pt-3">
            <p className="text-label text-fg-2">Try</p>
            <ul>
              {TRY.filter(([, , v]) => shown(v)).map(([s, where]) => (
                <li key={s}>
                  <button type="button" onClick={() => { setQ(s); setActive(-1) }} className="flex min-h-11 w-full items-center justify-between border-b border-line text-left text-body text-fg-1">
                    <span className="font-medium">{s}</span>
                    <span className="text-label text-fg-2">{where}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {lead && landing && (
          <div className={`m-3 rounded-card p-4 ${problem ? 'bg-danger-wash' : 'bg-ink-2'} ${cur === -1 ? 'ring-2 ring-brand-text' : ''}`}>
            <p className="text-heading font-semibold text-fg-1">{describeCapture(lead)}</p>
            {/* role=status so the reading is announced as it changes. */}
            <p role="status" className={`text-body ${problem ? 'text-danger-text' : 'text-fg-2'}`}>
              {problem ? `${problem}. Nothing will be saved.` : `Saves to ${landing.where}, ${lead.kind === 'task' ? prettyDay(lead.date) : when}`}
            </p>
            {!problem && (
              <div className="mt-3 flex items-center gap-2">
                <Button variant="primary" size="lg" onClick={() => save(lead)}>Save</Button>
                <Button variant="ghost" size="lg" onClick={() => { window.dispatchEvent(new CustomEvent(OPEN_QUICK_ADD, { detail: text })); setOpen(false) }}>Change details</Button>
              </div>
            )}
          </div>
        )}
        {lead && <p className="px-4 text-label text-fg-2">Not what you meant?</p>}

        <ul className="max-h-72 overflow-y-auto py-1">
          {rows.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => run(c)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-body ${i === cur ? 'bg-ink-2 text-fg-1' : 'text-fg-1'}`}
              >
                <span className="min-w-0 truncate">{c.label}</span>
                {c.hint && <span className="shrink-0 text-label text-fg-2">{c.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-line px-4 py-2 text-label text-fg-2">↵ {lead && cur === -1 ? (problem ? 'nothing to save' : 'save') : 'open'} · ↑↓ move · esc close</div>
      </div>
    </div>
  )
}
