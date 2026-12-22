import { useState } from 'react'
import { useJournal } from '../store'
import { useNav } from '../components/shell/nav'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { lastTrainView } from '../components/shell/training'
import { RevealLink, TrainCard, TrainGrid } from '../components/page/TrainCard'
import { Button } from '../components/ui/button'
import { SessionEdit } from '../components/fitness/History'
import { SetEditor } from '../components/gym/History'
import { SessionEditor } from '../components/homeworkout/SessionEditor'
import { PickleRow } from '../components/pickleball/Review'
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
 * `PickleRow`), saving through the same store calls, so there is one write
 * path per record. Pull-ups has no editor on its own page either, only
 * Delete, so that is what its row offers. Data: `lib/trainingHistory.ts`.
 *
 * Nutrition, Recovery and Cycle are in the Show menu too ("Other logs"), as
 * read-only rows: a row opens the record on its own page (Nutrition on that
 * day, Cycle's day window, Recovery's reset or urge list), which writes it.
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

const SELECT = 'mt-1.5 block min-h-12 w-full rounded-control border border-ctl-ring bg-ink-2 px-3 text-body font-normal text-fg-1 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none'

export function History() {
  const { data } = useJournal()
  const nav = useNav()
  const [kind, setKind] = useState<Kind | 'all'>(() => {
    const asked = readDeepLink().kind
    return [...KINDS, ...LOG_KINDS].find((k) => k.id === asked)?.id ?? 'all'
  })
  /* A log kind whose page is switched off in Settings is not offered, as its tab is not. */
  const gates = { cycle: data.settings.cycleTrackerEnabled, nofap: data.settings.nofapEnabled }
  const logKinds = LOG_KINDS.filter((k) => !k.gate || gates[k.gate])
  const today = todayISO()
  const [when, setWhen] = useState<When>('30')
  const [limit, setLimit] = useState(PAGE)
  const rows = trainingHistory(data, kind, when, today)
  const label = [...KINDS, ...LOG_KINDS].find((k) => k.id === kind)?.label
  const log = isLogKind(kind)
  const noun = log ? (rows.length === 1 ? 'entry' : 'entries') : (rows.length === 1 ? 'session' : 'sessions')

  return (
    <>
      <PageHeaderSlot
        status="Every sport in one list."
        action={<Button className="min-h-11" onClick={() => nav(lastTrainView())}>Back to training</Button>}
      />
      <TrainGrid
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
              <ul aria-label={log ? `${label} entries, newest first` : 'Training sessions, newest first'} className="divide-y divide-line">
                {rows.slice(0, limit).map((r) => <Row key={`${r.kind}-${r.id}`} row={r} />)}
              </ul>
            )}
            {rows.length > limit && (
              <RevealLink onClick={() => setLimit((n) => n + PAGE)} className="mt-2">Show older</RevealLink>
            )}
          </TrainCard>
        }
        aside={<>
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
    </>
  )
}

/** One session: a row that opens its own page's editor in place. */
function Row({ row }: { row: HistoryRow }) {
  const { data, updateWorkout, removeWorkout, updatePickleball, removePickleball } = useJournal()
  const nav = useNav()
  const [open, setOpen] = useState(false)

  if (row.kind === 'nutrition' || row.kind === 'recovery' || row.kind === 'cycle') {
    // Read only: the row opens the record on its own page, which writes it.
    const r = row
    const go = () => {
      if (r.kind === 'recovery') {
        rememberChapter({ key: 'recovery.group', value: r.panel ?? 'reference' })
        openView(nav, 'recovery', { guide: '1' })
      } else openView(nav, LOG_VIEW[r.kind], { on: r.date })
    }
    return (
      <li>
        <button type="button" onClick={go} className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left">
          <span className="min-w-0">
            <span className="block text-body font-semibold text-fg-1">{r.title}</span>
            <span className="block text-body text-fg-2">{r.detail}</span>
          </span>
          <span className="shrink-0 text-body text-fg-2">{prettyDay(r.date)}</span>
        </button>
      </li>
    )
  }

  if (row.kind === 'pickleball') {
    // Newest first, as Pickleball orders the form's dropdowns.
    const sessions = [...(data.pickleball ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))
    return <PickleRow p={row.session} tap
      partnerNames={recentThenFrequent(sessions.map((x) => x.partner))}
      venueNames={recentThenFrequent(sessions.map((x) => x.location))}
      onSave={(patch) => updatePickleball(row.id, patch)} onDelete={() => removePickleball(row.id)} />
  }

  const w = row.workout
  const close = () => setOpen(false)
  const save = (patch: Parameters<typeof updateWorkout>[1]) => { updateWorkout(w.id, patch); close() }
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left">
        <span className="min-w-0">
          <span className="block text-body font-semibold text-fg-1">{row.title}</span>
          <span className="block text-body text-fg-2">{row.detail}</span>
        </span>
        <span className="shrink-0 text-body text-fg-2">{prettyDay(row.date)}</span>
      </button>
      {open && (
        <div className="space-y-3 pb-4">
          {row.kind === 'cardio' && <SessionEdit workout={w} unit={data.settings.distanceUnit} onSave={save} onCancel={close} />}
          {row.kind === 'strength' && <SetEditor workout={w} unit={data.settings.weightUnit} onSave={save} onCancel={close} />}
          {row.kind === 'home' && <SessionEditor workout={w} onSave={save} onCancel={close} />}
          {/* The store's delete offers Undo, as on Pull-ups and Pickleball. */}
          <Button variant="danger" size="lg" className="min-h-11"
            aria-label={`Delete session, ${row.title.toLowerCase()} on ${prettyDay(row.date)}`}
            onClick={() => { close(); removeWorkout(w.id) }}>
            Delete session
          </Button>
        </div>
      )}
    </li>
  )
}
