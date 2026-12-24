import { CheckSquare, TrendUp, Trophy } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useState } from 'react'
import { useJournal } from '../store'
import { Card, Input, Segmented } from '../components/ui'
import { Button } from '../components/ui/button'
import { CheckRow } from '../components/ui/checkbox'
import { Page } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { addDays, dayDiff, prettyDay, todayISO } from '../lib/date'
import type { Challenge } from '../lib/types'
import { fullLabelOf } from '../domain/activities'
import { challengeRuleKey } from '../lib/recordKeys'
import { useConfirm } from '../components/ConfirmDialog'
import { QuietSection } from '../components/CollapsibleSection'
import { notify } from '../lib/notify'
import { useDevice } from '../components/shell/device'
import { ChallengesPhone } from '../components/challenges/ChallengesPhone'
import { NewChallengeForm } from '../components/challenges/NewChallengeForm'
import { MissRule } from '../components/challenges/MissRule'
import {
  isDayComplete, missedDays, completedDays, isFinished,
  rulesDoneOn, longestStreak, daysCounted, ruleCompletion,
} from '../lib/challenges'

/**
 * PLAN · CHALLENGES (round two redesign): finish today's rules.
 *
 * OWNS: the header status and Mark all done, today's rules as wide tiles,
 * the day calendar and a picked day, the "So far" card, archive and delete.
 * DOES NOT OWN: the phone drawing (`challenges/ChallengesPhone.tsx`, which
 * borrows the calendar, the note and the form from here), the arithmetic
 * (`lib/challenges.ts`).
 *
 * What moved:
 * - The amber warning is a calm status line: "75 Hard: 18 of 75 days. A
 *   missed day starts again at day 1." The count is `daysCounted`, the same
 *   one Goals shows, and "When I miss a day" under So far decides it.
 * - Today is the wide card at the top. Its rules and the "rule by rule"
 *   list were the same five rules twice; each tile now has its checkbox and
 *   "9 of 18 days".
 * - Days done, missed and best streak sit beside a compact calendar: filled
 *   is done, outlined is missed, grey is still to come. A day opens below it.
 * - Archive and delete are one link; delete asks first.
 *
 * Every number belongs to one arithmetic, as before:
 *     days done + days missed + today = the day you are on = `elapsedDay`
 */
export function Challenges() {
  const { data, addChallenge, toggleChallengeRule, undo } = useJournal()
  const [creating, setCreating] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)
  // Which day the calendar has open. Not sticky: one visit's "what did I do on
  // day 43", not a preference. (A past day's notes are only readable here.)
  const [picked, setPicked] = useState<string | null>(null)
  const all = data.challenges ?? []
  const active = all.filter((c) => !c.archived)
  const archived = all.filter((c) => c.archived)
  // Fall back to the first active challenge rather than trusting the stored id:
  // the focused one can be archived or deleted out from under this state.
  const focused = active.find((c) => c.id === focusId) ?? active[0]
  const today = todayISO()
  const phone = useDevice() === 'mobile'

  const archivedList = archived.length > 0 && (
    <QuietSection
      title={<>Completed &amp; archived</>}
      subtitle={`${archived.length} past challenge${archived.length === 1 ? '' : 's'}`}
    >
      <ul className="space-y-2 text-body">
        {archived.map((c) => (
          <li key={c.id} className="flex items-center justify-between rounded-card bg-ink-2 px-3 py-2">
            <span className="text-fg-1">
              <Icon as={Trophy} size="sm" className="mr-1 inline text-fg-2" />{c.name}, {c.durationDays} days
            </span>
            <span className="text-label text-fg-2">{completedDays(data, c, today)} days done</span>
          </li>
        ))}
      </ul>
    </QuietSection>
  )

  if (phone) {
    return (
      <ChallengesPhone
        active={active}
        focused={focused}
        onFocus={setFocusId}
        today={today}
        note={(index, day) => focused && <RuleNote challengeId={focused.id} day={day} index={index} />}
        calendar={(at, onPick) => focused && <ChallengeCalendar challenge={focused} today={today} picked={at} onPick={(d) => d && onPick(d)} />}
        newForm={(done) => <NewChallengeForm onCreate={(c) => { addChallenge(c); done() }} />}
        archived={archivedList}
      />
    )
  }

  const notStarted = !!focused && dayDiff(focused.startDate, today) < 0
  const finished = !!focused && isFinished(data, focused, today)
  const open = focused && !notStarted && !finished
    ? focused.rules.map((_, i) => i).filter((i) => !rulesDoneOn(data, focused.id, today).includes(i))
    : []
  const status = !focused
    ? 'A fixed number of days, and a short list of rules you tick each day.'
    : notStarted ? `${focused.name} starts ${prettyDay(focused.startDate)}.`
    : finished ? `${focused.name}: all ${focused.durationDays} days done.`
    : `${focused.name}: ${daysCounted(data, focused, today)} of ${focused.durationDays} days.${focused.strict ? ' A missed day starts again at day 1.' : ''}`

  function markAll() {
    if (!focused || !open.length) return
    for (const i of open) toggleChallengeRule(focused.id, today, i)
    const n = open.length
    notify.undo(`${n} ${n === 1 ? 'rule' : 'rules'} marked done`, () => { for (let k = 0; k < n; k++) undo() })
  }

  return (
    <Page width="wide" className="gap-5 sm:gap-5">
      <PageHeaderSlot
        status={status}
        // While the form is open its Start challenge is the one filled button.
        action={creating ? undefined : open.length > 0
          ? <Button variant="primary" size="lg" onClick={markAll}>Mark all done</Button>
          : !focused ? <Button variant="primary" size="lg" onClick={() => setCreating(true)}>New challenge</Button> : undefined}
      />

      {creating && (
        <Card title="New challenge" hideInfo right={
          <button type="button" onClick={() => setCreating(false)} className="min-h-11 px-1 text-body font-medium text-sec-text hover:underline">Cancel</button>
        }>
          <NewChallengeForm onCreate={(c) => { addChallenge(c); setCreating(false) }} />
        </Card>
      )}

      {!focused && !creating && (
        <Card title="No challenge running" hideInfo>
          <p className="text-body text-fg-2">Start one with New challenge: 75 Hard, 90 days, or your own rules.</p>
        </Card>
      )}

      {focused && (
        <TodayCard challenge={focused} today={today} active={active} onFocus={(id) => { setFocusId(id); setPicked(null) }}
          notStarted={notStarted} finished={finished} />
      )}

      {focused && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Card title={`All ${focused.durationDays} days`} hideInfo right={<span className="text-label text-fg-2">Filled: done. Outlined: missed. Grey: to come.</span>}>
            <ChallengeCalendar challenge={focused} today={today} picked={picked} onPick={setPicked} />
            {picked && <DayPanel challenge={focused} today={today} picked={picked} onClear={() => setPicked(null)} />}
          </Card>
          <SoFar challenge={focused} today={today} onNew={() => setCreating(true)} />
        </div>
      )}

      {archivedList}
    </Page>
  )
}

/** Today's rules as wide tiles: the checkbox, the rule, and "9 of 18 days". */
function TodayCard({ challenge: c, today, active, onFocus, notStarted, finished }: {
  challenge: Challenge
  today: string
  active: Challenge[]
  onFocus: (id: string) => void
  notStarted: boolean
  finished: boolean
}) {
  const { data, toggleChallengeRule } = useJournal()
  const done = rulesDoneOn(data, c.id, today)
  const counts = ruleCompletion(data, c, today)
  return (
    <Card icon={CheckSquare} title="Today" hideInfo right={
      <span className="flex flex-wrap items-center gap-3">
        {active.length > 1 && <Segmented value={c.id} onChange={onFocus} options={active.map((a) => ({ value: a.id, label: a.name }))} />}
        {!notStarted && !finished && <span className="text-body text-fg-2">{done.length} of {c.rules.length} done</span>}
      </span>
    }>
      {finished ? (
        <p className="text-body text-fg-1">{c.durationDays} days done. Archive it under So far to close it out.</p>
      ) : notStarted ? (
        <p className="text-body text-fg-2">Nothing to tick yet. Day 1 is {prettyDay(c.startDate)}.</p>
      ) : c.rules.length === 0 ? (
        <p className="text-body text-fg-2">This challenge has no rules, so every day counts as done.</p>
      ) : (
        <ul data-day-panel="rules" className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
          {c.rules.map((rule, i) => {
            const on = done.includes(i)
            const r = counts[i]
            return (
              <li key={i} className={`rounded-[1rem] ${on ? 'bg-sec-soft' : 'bg-ink-2'}`}>
                {/* The whole tile is the checkbox (sub-screen review): a
                    <label> round a Radix box does not forward the click, so
                    the target was the 20px mark. */}
                <CheckRow
                  checked={on}
                  onCheckedChange={() => toggleChallengeRule(c.id, today, i)}
                  className="items-start rounded-[1rem] p-4 hover:bg-transparent"
                >
                  <span className="block whitespace-normal text-body font-semibold text-fg-1">{rule}</span>
                  <span className="block whitespace-normal text-label text-fg-2">{r.done} of {r.of} days</span>
                </CheckRow>
                {on && <div className="px-4 pb-4"><RuleNote challengeId={c.id} day={today} index={i} /></div>}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** Days done, missed and best streak; New challenge; archive or delete behind one link. */
function SoFar({ challenge: c, today, onNew }: { challenge: Challenge; today: string; onNew: () => void }) {
  const { data, updateChallenge, removeChallenge } = useJournal()
  const confirm = useConfirm()
  const [manage, setManage] = useState(false)
  const facts = [
    { n: completedDays(data, c, today), label: 'days done' },
    { n: missedDays(data, c, today), label: 'missed' },
    { n: longestStreak(data, c, today), label: 'best streak' },
  ]
  return (
    <Card icon={TrendUp} title="So far" hideInfo>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col-reverse">
            <dt className="text-body text-fg-2">{f.label}</dt>
            <dd className="text-display leading-tight font-bold text-fg-1 tabular-nums">{f.n}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 border-t border-line pt-3">
        <MissRule strict={c.strict} onChange={(strict) => updateChallenge(c.id, { strict })} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={onNew}>New challenge</Button>
        <button type="button" aria-expanded={manage} onClick={() => setManage((m) => !m)} className="min-h-11 px-1 text-body font-medium text-sec-text hover:underline">Archive or delete</button>
      </div>
      {manage && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <Button size="lg" onClick={() => updateChallenge(c.id, { archived: true })}>Archive {c.name}</Button>
          <Button variant="danger" size="lg" onClick={async () => {
            if (await confirm({
              title: `Delete the “${c.name}” challenge?`,
              description: 'Its progress log and streak go with it. You can undo for ten seconds after.',
              confirmLabel: 'Delete challenge', destructive: true,
            })) removeChallenge(c.id)
          }}>Delete {c.name}</Button>
        </div>
      )}
    </Card>
  )
}

/**
 * A picked day, under the calendar: its rules, tickable, with their notes —
 * the same `RuleChecklist` as any day, because correcting day 43 and ticking
 * today are one operation with a different argument. A future day gets a
 * sentence instead of checkboxes: "not done yet" is not "missed".
 */
function DayPanel({ challenge: c, today, picked, onClear }: {
  challenge: Challenge
  today: string
  picked: string
  onClear: () => void
}) {
  const { data } = useJournal()
  const n = dayDiff(c.startDate, picked) + 1
  const ahead = dayDiff(picked, today) < 0
  const complete = isDayComplete(data, c, picked)
  const state = complete ? 'every rule ticked' : ahead ? 'still to come' : picked === today ? 'today, still open' : 'not completed'
  return (
    <section data-day-panel={picked} className="mt-4 border-t border-line pt-4" aria-label={`Day ${n}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-body font-semibold text-fg-1">Day {n}, {prettyDay(picked)}: <span className="font-normal text-fg-2">{state}</span></p>
        <button type="button" onClick={onClear} className="min-h-11 px-1 text-body font-medium text-sec-text hover:underline">Close day</button>
      </div>
      {ahead ? (
        <p className="text-body text-fg-2">Day {n} has not happened yet.</p>
      ) : c.rules.length === 0 ? (
        <p className="text-body text-fg-2">This challenge has no rules, so every day counts as done.</p>
      ) : (
        <RuleChecklist challenge={c} day={picked} />
      )}
    </section>
  )
}

/**
 * One numbered mark per day of the challenge, in challenge order ("I'm on day
 * 43"), and ONE control that opens a day. Filled is done, outlined is missed,
 * grey is to come; today carries an outline and the open day a ring.
 *
 * The marks are not buttons (sub-screen review): 75 buttons made a first view
 * of 90 controls, and a 44px floor on 75 cells is a wall. The marks are a
 * picture, `aria-hidden`; the select says every day and its state in words, so
 * colour is never the only sign, and on a phone it is the native wheel.
 */
function ChallengeCalendar({ challenge: c, today, picked, onPick }: {
  challenge: Challenge
  today: string
  picked: string | null
  onPick: (day: string | null) => void
}) {
  const { data } = useJournal()
  const days = Array.from({ length: c.durationDays }).map((_, i) => {
    const d = addDays(c.startDate, i)
    const complete = isDayComplete(data, c, d)
    const isToday = d === today
    const past = dayDiff(d, today) > 0
    const state = complete ? 'done' : isToday ? 'today' : past ? 'missed' : 'to come'
    return { d, i, complete, isToday, past, state }
  })
  return (
    <div className="space-y-3">
      <label className="block max-w-sm text-body font-semibold text-fg-1">Open a day
        <select
          data-challenge-day-pick
          value={picked ?? ''}
          onChange={(e) => onPick(e.target.value || null)}
          className="mt-2 block min-h-12 w-full rounded-control border border-ctl-ring bg-ink-2 px-3 text-body font-normal text-fg-1 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
        >
          <option value="">Choose a day</option>
          {days.map((x) => <option key={x.d} value={x.d}>{`Day ${x.i + 1}, ${prettyDay(x.d)}: ${x.state}`}</option>)}
        </select>
      </label>
      <ul data-challenge-days aria-hidden="true" className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-2">
        {days.map((x) => {
          const look = x.complete ? 'bg-sec-sel text-sec-on-sel'
            : x.past ? 'border-2 border-danger-text text-danger-text'
            : 'bg-ink-2 text-fg-2'
          return (
            <li
              key={x.d}
              data-day={x.d}
              className={`grid h-9 place-items-center rounded-[0.5rem] text-label font-semibold tabular-nums ${look} ${x.isToday ? 'outline-2 outline-offset-1 outline-sec-text' : ''} ${x.d === picked ? 'ring-2 ring-fg-1' : ''}`}
            >
              {x.i + 1}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * A DAY'S RULES, TICKABLE, FOR ANY DAY — not only today.
 *
 * It was inside `TodayCard` and hard-wired to `today`, which is the whole
 * reason a past day's notes could not be read: `toggleChallengeRule` and
 * `setChallengeRuleNote` have always taken a `day` argument, and the store has
 * always been able to correct any of the seventy-five. The capability was
 * there and the affordance was not — the same finding `docs/design/USER-CONTROL.md`
 * was written after Home Workout shipped a history whose only control deleted
 * on the first click.
 */
function RuleChecklist({ challenge: c, day }: { challenge: Challenge; day: string }) {
  const { data, toggleChallengeRule } = useJournal()
  const done = rulesDoneOn(data, c.id, day)
  return (
    <ul className="space-y-2">
      {c.rules.map((rule, i) => {
        const ruleDone = done.includes(i)
        return (
          <li key={i}>
            {/* A checkbox, not a switch. Ticking a rule records that a thing
                happened on a date; a switch says a setting is on from now
                until you change it. `min-h-11` because the whole row is the
                target (WCAG 2.5.5): `CheckRow` makes the row the Radix
                control, since a label round the box does not forward the
                click. */}
            <CheckRow checked={ruleDone} onCheckedChange={() => toggleChallengeRule(c.id, day, i)} className="rounded-card bg-ink-2 px-3 hover:bg-ink-3">
              <span className={`whitespace-normal ${ruleDone ? 'text-fg-2 line-through' : 'text-fg-1'}`}>{rule}</span>
            </CheckRow>
            {/* A rule used to be a string and a tick, which says a day counted
                and nothing about what happened. 75 Hard asks for "Two 45-min
                workouts (1 outdoor)" — you could mark it done and never record
                WHICH two, or which was the outdoor one. Reported exactly that
                way: "what kind of workout should I enter in here?"

                Only on a ticked rule. An empty box under every unticked rule
                is four fields of clutter on a card whose job is a four-second
                daily tick, and there is nothing to describe until the thing
                has happened. */}
            {ruleDone && <RuleNote challengeId={c.id} day={day} index={i} />}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * What a rule actually was, on a day.
 *
 * Free text, with the day's logged workouts offered as one-tap fills. The fills
 * are the point: a 45-minute workout rule and the workout you logged this
 * morning were two records of one event with nothing joining them, and the
 * cheapest honest join is to let the user put the session's own name in the
 * note rather than invent a schema relation and a matching heuristic. Pressing
 * a chip is the user asserting the link, which is the one thing a heuristic
 * cannot do correctly.
 *
 * Saved on blur rather than per keystroke: this writes to the journal, and the
 * journal is what every sync target debounces on.
 */
function RuleNote({ challengeId, day, index }: { challengeId: string; day: string; index: number }) {
  const { data, setChallengeRuleNote } = useJournal()
  const saved = data.challengeNotes?.[challengeRuleKey(challengeId, day, index)] ?? ''
  const [text, setText] = useState(saved)
  // The saved value is the source of truth when it changes underneath (a sync
  // pull, another device); the local state exists only so typing is not a
  // journal write per character.
  const [seen, setSeen] = useState(saved)
  if (saved !== seen) { setSeen(saved); setText(saved) }
  const todaysWorkouts = (data.workouts ?? []).filter((w) => w.date === day)
  return (
    <div className="mt-1 ml-3 space-y-1">
      <label className="block">
        <span className="sr-only">What was it?</span>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setChallengeRuleNote(challengeId, day, index, text)}
          placeholder="What was it? (optional)"
          className="text-body"
        />
      </label>
      {todaysWorkouts.length > 0 && text.trim() === '' && (
        <div className="flex flex-wrap items-center gap-1">
          {/* "today" only when it IS today. The note editor now opens on any
              of the seventy-five days, and a Day-6 panel offering "Logged
              today" above two sessions from October 13th is a label making a
              claim about a date it is not on. */}
          <span className="text-micro text-fg-2">{day === todayISO() ? 'Logged today:' : 'Logged that day:'}</span>
          {todaysWorkouts.map((w) => {
            // `fullLabelOf`, so the chip carries the sub-activity too — "Run ·
            // Intervals" rather than "Run", which is exactly the detail this
            // whole change is about not losing.
            const label = [fullLabelOf(w.activity, w.subActivity), w.durationMin ? `${w.durationMin} min` : null]
              .filter(Boolean)
              .join(' · ')
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => { setText(label); setChallengeRuleNote(challengeId, day, index, label) }}
                className="min-h-11 rounded-pill bg-ink-2 px-3 text-label text-fg-1 hover:bg-ink-3 active:scale-95"
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
