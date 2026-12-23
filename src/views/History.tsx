import { useEffect, useRef, useState } from 'react'
import { useJournal } from '../store'
import { useNav } from '../components/shell/nav'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { lastTrainView } from '../components/shell/training'
import { useDevice } from '../components/shell/device'
import { RevealLink, TrainCard, TrainGrid } from '../components/page/TrainCard'
import { Button } from '../components/ui/button'
import { Sheet } from '../components/ui/sheet'
import { SessionEdit } from '../components/fitness/History'
import { FITNESS_PANELS } from '../components/fitness/panels'
import { SetEditor } from '../components/gym/History'
import { SessionEditor } from '../components/homeworkout/SessionEditor'
import { PickleEdit } from '../components/pickleball/Review'
import { PB_PANELS } from '../components/pickleball/panels'
import { openView, readDeepLink } from '../lib/deepLink'
import { rememberChapter } from '../lib/guides'
import { recentThenFrequent } from '../lib/pickleball'
import { KINDS, LOG_KINDS, WHEN, isLogKind, trainingHistory, type HistoryRow, type Kind, type LogKind, type When } from '../lib/trainingHistory'
import { answer, type QuestionId } from '../lib/historyAnswers'
import { prettyDay, todayISO } from '../lib/date'
import type { ViewId } from '../components/shell/viewChrome'

/**
 * ONE TRAINING HISTORY (round two redesign, 8.6): every sport's past
 * sessions in one list, newest first, with two menus: what and when.
 *
 * Owns: the menus, the list and which row is open. Does NOT own a single
 * write. A row opens the editor its own page uses (Cardio's `SessionEdit`,
 * Strength's `SetEditor`, Home workout's `SessionEditor`, Pickleball's
 * `PickleEdit`), saving through the same store calls, so there is one write
 * path per record. Pull-ups has no editor on its own page either, only
 * Delete, so that is what its row offers. Data: `lib/trainingHistory.ts`.
 *
 * ONE ROW OPEN AT A TIME, and its editor is a panel beside the list on a
 * desktop (a `Sheet` on a phone), so the list never jumps or grows. When
 * every row opened its editor in place, 20 open rows reached 13,764 px and
 * 459 controls (sub-screen review, 2026-12-22).
 *
 * Nutrition, Recovery and Cycle are in the Show menu too ("Other logs"), as
 * read-only rows: a row opens the record on its own page (Nutrition on that
 * day, Cycle's day window, Recovery's reset or urge list), which writes it.
 *
 * Cardio and Pickleball link here ("See all in History") instead of
 * repeating the list. With either picked, the aside names that page's other
 * record panels (Volume, Bests, Matchups...), each opened where it lives.
 *
 * Beside the list, the mockup's questions: each one has a sentence computed
 * from the journal with its sample, or "Not enough data yet" under a floor
 * (`lib/historyAnswers.ts`), and opens the page panel that answers it at
 * length (spec table in 8.6). A chart per question is a later step.
 */
const PAGE = 20

const QUESTIONS: { id: QuestionId; q: string; view: ViewId; sticky?: { key: string; value: string } }[] = [
  { id: 'training', q: 'Am I training enough?', view: 'fitness', sticky: { key: 'fitness.group', value: 'volume' } },
  { id: 'stronger', q: 'Am I getting stronger?', view: 'gym', sticky: { key: 'gym.panel', value: 'strength' } },
  { id: 'neglect', q: 'What am I neglecting?', view: 'gym', sticky: { key: 'gym.panel', value: 'balance' } },
  { id: 'play', q: 'When do I play best?', view: 'pickleball', sticky: { key: 'pickleball.group', value: 'results' } },
  { id: 'milestone', q: 'What is my next milestone?', view: 'insights-records' },
]

/** Where a log row opens: its own page, on the record (`lib/trainingHistory.ts` LOG_KINDS). */
const LOG_VIEW: Record<LogKind, ViewId> = { nutrition: 'nutrition', recovery: 'recovery', cycle: 'cycle' }

/** A sport page's record panels other than its session list, by the kind picked here. */
const MORE: Partial<Record<Kind, { view: ViewId; label: string; key: string; panels: readonly { id: string; label: string }[] }>> = {
  cardio: { view: 'fitness', label: 'Cardio', key: 'fitness.group', panels: FITNESS_PANELS },
  pickleball: { view: 'pickleball', label: 'Pickleball', key: 'pickleball.group', panels: PB_PANELS },
}

const SELECT = 'mt-1.5 block min-h-12 w-full rounded-control border border-ctl-ring bg-ink-2 px-3 text-body font-normal text-fg-1 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none'

const keyOf = (r: HistoryRow) => `${r.kind}-${r.id}`

export function History() {
  const { data } = useJournal()
  const nav = useNav()
  const phone = useDevice() === 'mobile'
  const [kind, setKind] = useState<Kind | 'all'>(() => {
    const asked = readDeepLink().kind
    return [...KINDS, ...LOG_KINDS].find((k) => k.id === asked)?.id ?? 'all'
  })
  /* A log kind whose page is switched off in Settings is not offered, as its tab is not. */
  const gates = { cycle: data.settings.cycleTrackerEnabled, nofap: data.settings.nofapEnabled, focused: (data.settings.layout ?? 'focused') === 'focused' }
  const logKinds = LOG_KINDS.filter((k) => !k.gate || gates[k.gate])
  const today = todayISO()
  const [when, setWhen] = useState<When>('30')
  const [limit, setLimit] = useState(PAGE)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const rows = trainingHistory(data, kind, when, today)
  // A row filtered away, or deleted, closes its panel with it.
  const opened = rows.find((r) => keyOf(r) === openKey && !isLogKind(r.kind))
  const close = () => setOpenKey(null)
  const label = [...KINDS, ...LOG_KINDS].find((k) => k.id === kind)?.label
  const log = isLogKind(kind)
  const more = kind === 'all' || log ? undefined : MORE[kind]
  const noun = log ? (rows.length === 1 ? 'entry' : 'entries') : (rows.length === 1 ? 'session' : 'sessions')

  return (
    <>
      <PageHeaderSlot
        status="Every sport in one list."
        action={<Button className="min-h-11" onClick={() => nav(lastTrainView())}>Back to training</Button>}
      />
      <TrainGrid
        wideAside
        main={
          <TrainCard title={log ? label : 'Sessions'} right={`${rows.length} ${noun}`}>
            <div className="mb-2 flex flex-wrap gap-3">
              <label className="min-w-[9rem] flex-1 text-body font-semibold text-fg-1">Show
                <select value={kind} onChange={(e) => { setKind(e.target.value as Kind | 'all'); setLimit(PAGE) }} className={SELECT}>
                  <option value="all">All training</option>
                  {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  <optgroup label="Other logs">
                    {logKinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  </optgroup>
                </select>
              </label>
              <label className="min-w-[9rem] flex-1 text-body font-semibold text-fg-1">When
                <select value={when} onChange={(e) => { setWhen(e.target.value as When); setLimit(PAGE) }} className={SELECT}>
                  {WHEN.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </label>
            </div>
            {log && rows.length > 0 && <p className="mb-1 text-body text-fg-2">Read only here. A row opens it on the {label} page.</p>}
            {rows.length === 0 ? (
              <div className="py-3 text-body text-fg-2">
                <p>No {label ? label.toLowerCase() : 'training'} {log ? 'entries' : 'sessions'} {when === 'all' ? 'logged yet' : 'in this window'}.</p>
                {when !== 'all' && <RevealLink onClick={() => setWhen('all')}>Show all time</RevealLink>}
              </div>
            ) : (
              <ul aria-label={log ? `${label} entries, newest first` : 'Training sessions, newest first'} className="flex flex-col">
                {rows.slice(0, limit).map((r) => (
                  <Row key={keyOf(r)} row={r} phone={phone} open={opened === r}
                    onOpen={() => setOpenKey(opened === r ? null : keyOf(r))} />
                ))}
              </ul>
            )}
            {rows.length > limit && (
              <RevealLink onClick={() => setLimit((n) => n + PAGE)} className="mt-2">Show older</RevealLink>
            )}
          </TrainCard>
        }
        aside={<>
          {opened && !phone && <EditPanel row={opened} onClose={close} />}
          {more && (
            <TrainCard title={`More on ${more.label}`}>
              {/* The sport page's own record panels this list does not
                  repeat, each opened where it lives (`?guide=1`). */}
              <ul className="flex flex-col">
                {more.panels.filter((x) => x.id !== 'sessions').map((x) => (
                  <li key={x.id}>
                    <RevealLink onClick={() => { rememberChapter({ key: more.key, value: x.id }); openView(nav, more.view, { guide: '1' }) }}>
                      {x.label}
                    </RevealLink>
                  </li>
                ))}
              </ul>
            </TrainCard>
          )}
          <TrainCard title="Ask your data">
            {/* The answer is one sentence from the journal, with its sample
                (`lib/historyAnswers.ts`); the question opens the panel that
                answers it at length. */}
            <ul className="flex flex-col gap-4">
              {QUESTIONS.map((x) => (
                <li key={x.q}>
                  <Button size="lg" className="h-auto min-h-12 w-full justify-start py-2 text-left whitespace-normal"
                    onClick={() => { rememberChapter(x.sticky); openView(nav, x.view, x.sticky ? { guide: '1' } : {}) }}>
                    {x.q}
                  </Button>
                  <p className="mt-1.5 text-body text-fg-2">{answer(x.id, data, today)}</p>
                </li>
              ))}
            </ul>
          </TrainCard>
          <TrainCard title="Bring your data">
            <p className="text-body text-fg-2">Import from Apple Health, or download a spreadsheet.</p>
            <RevealLink onClick={() => openView(nav, 'settings', { tab: 'data' })} className="mt-2">Import or download</RevealLink>
          </TrainCard>
        </>}
      />
      {opened && phone && (
        <Sheet open onOpenChange={(o) => { if (!o) close() }} title="Edit session" description={`${opened.title}, ${prettyDay(opened.date)}`}>
          <Editor key={keyOf(opened)} row={opened} onClose={close} />
        </Sheet>
      )}
    </>
  )
}

/** One row. A session opens its editor beside the list, or in a sheet on a phone. */
function Row({ row, open, phone, onOpen }: { row: HistoryRow; open: boolean; phone: boolean; onOpen: () => void }) {
  const nav = useNav()
  const text = (
    <>
      <span className="min-w-0">
        <span className="block text-body font-semibold text-fg-1">{row.title}</span>
        <span className="block text-body text-fg-2">{row.detail}</span>
      </span>
      <span className="shrink-0 text-body text-fg-2">{prettyDay(row.date)}</span>
    </>
  )
  const look = 'flex min-h-14 w-full items-center justify-between gap-3 rounded-control px-3 py-3 text-left'

  if (row.kind === 'nutrition' || row.kind === 'recovery' || row.kind === 'cycle') {
    // Read only: the row opens the record on its own page, which writes it.
    const r = row
    const go = () => {
      if (r.kind === 'recovery') {
        rememberChapter({ key: 'recovery.group', value: r.panel ?? 'reference' })
        openView(nav, 'recovery', { guide: '1' })
      } else openView(nav, LOG_VIEW[r.kind], { on: r.date })
    }
    return <li><button type="button" onClick={go} className={`${look} hover:bg-sec-soft`}>{text}</button></li>
  }

  return (
    <li>
      {/* Desktop: a disclosure of the panel beside the list. Phone: a sheet,
          announced as a dialog, as `Cell opensSheet` is. */}
      <button type="button" onClick={onOpen}
        aria-expanded={phone ? undefined : open}
        aria-controls={!phone && open ? 'history-edit' : undefined}
        aria-haspopup={phone ? 'dialog' : undefined}
        className={`${look} ${open ? 'bg-sec-soft' : 'hover:bg-sec-soft'}`}>
        {text}
      </button>
    </li>
  )
}

/**
 * The open session's editor, as a card beside the list. Sticky, so a row low
 * in the list still has its form in view; focus moves to its heading, which
 * also brings it into view where the grid has stacked.
 */
function EditPanel({ row, onClose }: { row: HistoryRow; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: false }) }, [row.id])
  return (
    <section id="history-edit" aria-labelledby="history-edit-title"
      className="sticky top-4 max-h-[calc(100dvh-2rem)] min-w-0 overflow-y-auto rounded-card bg-card p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="history-edit-title" ref={heading} tabIndex={-1} className="text-heading font-bold text-fg-1 outline-none">Edit session</h2>
        <p className="text-body text-fg-2">{row.title}, {prettyDay(row.date)}</p>
      </div>
      <Editor key={keyOf(row)} row={row} onClose={onClose} />
    </section>
  )
}

/** The editor the session's own page uses, and Delete. Every write is that page's store call. */
function Editor({ row, onClose }: { row: HistoryRow; onClose: () => void }) {
  const { data, updateWorkout, removeWorkout, updatePickleball, removePickleball } = useJournal()
  if (row.kind === 'pickleball') {
    // Newest first, as Pickleball orders the form's dropdowns.
    const sessions = [...(data.pickleball ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))
    return <PickleEdit p={row.session}
      partnerNames={recentThenFrequent(sessions.map((x) => x.partner))}
      venueNames={recentThenFrequent(sessions.map((x) => x.location))}
      onSave={(patch) => { updatePickleball(row.id, patch); onClose() }}
      onCancel={onClose}
      onDelete={() => { onClose(); removePickleball(row.id) }} />
  }
  if (!('workout' in row)) return null
  const w = row.workout
  const save = (patch: Parameters<typeof updateWorkout>[1]) => { updateWorkout(w.id, patch); onClose() }
  return (
    <div className="space-y-3">
      {row.kind === 'cardio' && <SessionEdit workout={w} unit={data.settings.distanceUnit} onSave={save} onCancel={onClose} />}
      {row.kind === 'strength' && <SetEditor workout={w} unit={data.settings.weightUnit} onSave={save} onCancel={onClose} />}
      {row.kind === 'home' && <SessionEditor workout={w} onSave={save} onCancel={onClose} />}
      <div className="flex flex-wrap gap-2">
        {/* The store's delete offers Undo, as on Pull-ups and Pickleball. */}
        <Button variant="danger" size="lg" className="min-h-11"
          aria-label={`Delete session, ${row.title.toLowerCase()} on ${prettyDay(row.date)}`}
          onClick={() => { onClose(); removeWorkout(w.id) }}>
          Delete session
        </Button>
        {/* Pull-ups has no editor, so nothing else here closes the panel. */}
        {row.kind === 'pullups' && <Button variant="secondary" size="lg" className="min-h-11" onClick={onClose}>Close</Button>}
      </div>
    </div>
  )
}
