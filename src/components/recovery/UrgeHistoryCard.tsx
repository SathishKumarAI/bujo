import { useState } from 'react'
import { HandFist, Trash } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card, Empty, Input, Pill } from '../ui'
import { Button } from '../ui/button'
import { Sheet } from '../ui/sheet'
import { useJournal } from '../../store'
import { useConfirm } from '../ConfirmDialog'
import { useDevice } from '../shell/device'
import { onRaised } from '../../lib/colors'
import { prettyDay } from '../../lib/date'
import { useCappedList } from '../../lib/useCappedList'
import { ShowMore } from '../ShowMore'
import { techniqueRanking, tiedLabel, topTied, TECH_LABEL, urgeDisplay } from '../../lib/urge'
import { haltTally } from '../../lib/streak'
import { discreetly } from '../../lib/discreet'
import { StrengthPick } from './MomentCard'
import { INTENSITY_WORD } from './useUrgeDraft'

/**
 * EVERY URGE YOU LOGGED, and what it taught — out of the act column.
 *
 * WHAT THIS FILE OWNS: the two tallies (`part="summary"`, the Win or loss
 * panel), the list, its editor and its delete (`part="list"`, behind "See all
 * and edit").
 * WHAT IT DOES NOT OWN: logging an urge (`UrgeSurfingCard`, which stays in the
 * act), or the ranking arithmetic (`lib/urge.ts`).
 *
 * ── Why it moved ─────────────────────────────────────────────────────────
 *
 * `UrgeSurfingCard` was doing four jobs: a form with twenty-odd chips, two
 * tally panels, a fifteen-row history and a footnote — all in a 424px act
 * column. Reported by pasting the whole column back with "a lot of content in
 * here is not needed, we can move some of the content into the manual".
 *
 * The tallies and the list are things you READ — `REUSABLE-PATTERNS.md` §29,
 * the record of a thing lives with what it explains — and the act is for what
 * you DO. Same move as Nutrition's day log, which came out of its act for the
 * same reason and shortened the column by the same kind of margin.
 *
 * ── And it could not be corrected ────────────────────────────────────────
 *
 * The old list's only affordance was a `×` that deleted on the first click.
 * That is, word for word, the failure `docs/USER-CONTROL.md` was written
 * after — Home Workout shipped exactly it — and it was still here on the
 * record of someone's hardest moments. Now: a named **Edit** that opens the
 * trigger, the day and the intensity, and a delete that says what it is
 * removing and goes through the store's undo.
 */
export function UrgeHistoryCard({ part = 'summary' }: {
  /**
   * ONE LIST (sub-screen review, Recovery item 6). `summary` is the Win or
   * loss panel: the two tallies, no rows. `list` is every row with Edit, the
   * page's one full list, opened from Recent's "See all and edit".
   */
  part?: 'summary' | 'list'
}) {
  const { data, updateUrge, removeUrge } = useJournal()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<string | null>(null)
  const phone = useDevice() === 'mobile'

  const techRank = techniqueRanking(data.nofap.urgeLog ?? [])
  const haltRank = haltTally(data)
  /* A TIE IS NOT A WINNER. Both headlines read `rows[0]` of a descending
     sort, so "Lonely most often · 6×" printed above `Lonely 6 · Tired 6` —
     the winner decided by the order the states are declared in. */
  const techTop = topTied(techRank)
  const haltTop = topTied(haltRank)
  const urges = [...(data.nofap.urgeLog ?? [])].sort((a, b) => ((a.at ?? a.date) < (b.at ?? b.date) ? 1 : -1))
  const list = useCappedList(urges, 6)
  const fmtTime = (iso?: string) => {
    try { return iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '' } catch { return '' }
  }
  /* Delete asks first and names what it removes — `USER-CONTROL.md`. One
     handler for both drawings, so the phone row cannot drift from it. */
  const remove = async (u: (typeof urges)[number]) => {
    if (await confirm({
      title: 'Delete this urge?',
      description: `“${nameOf(u)}” on ${prettyDay(u.date)} comes off the record, and off the technique and HALT tallies with it.`,
      confirmLabel: 'Delete urge',
      destructive: true,
    })) { setEditing(null); removeUrge(u.id) }
  }
  /* The editor: inline under the row on desktop, in a sheet on a phone —
     nothing opens in place there (owner, 2026-11-13; COD-590). */
  const editor = (u: (typeof urges)[number]) => (
    <div className={phone ? 'flex flex-col gap-3' : 'mt-2 grid grid-cols-1 gap-2 @min-[22rem]/urge:grid-cols-[1fr_auto]'}>
      <label className="block text-micro text-fg-2">
        What it was
        <Input
          value={u.trigger ?? ''}
          onChange={(e) => updateUrge(u.id, { trigger: e.target.value })}
          placeholder="What set it off"
          aria-label={`What the urge on ${prettyDay(u.date)} was`}
          className="mt-0.5 py-1"
        />
      </label>
      <label className="block text-micro text-fg-2">
        Day
        <Input
          type="date"
          value={u.date}
          onChange={(e) => e.target.value && updateUrge(u.id, { date: e.target.value })}
          aria-label={`Day of the urge logged on ${prettyDay(u.date)}`}
          className="mt-0.5 py-1"
        />
      </label>
      {/* The same word chips as "Add strength or feelings" (Recovery item
          10), writing the same 1 to 5. */}
      <div className="col-span-full">
        <StrengthPick id={`urge-strength-${u.id}`} label="Strength" value={u.intensity} onChange={(n) => updateUrge(u.id, { intensity: n })} />
      </div>
    </div>
  )
  const open = phone ? urges.find((u) => u.id === editing) : undefined
  const before = data.nofap.urgesResisted ?? 0
  const discreet = discreetly(data.settings)
  const addictions = data.nofap.addictions ?? []
  /* One name per thing (item 7): the addiction it was logged against, or the
     reconciled preset word, through the private-label swap. */
  const nameOf = (u: (typeof urges)[number]) => discreet(urgeDisplay(u, addictions).name || 'Urge')
  const situationOf = (u: (typeof urges)[number]) => urgeDisplay(u, addictions).situation
  const strength = (n?: number) => (n ? INTENSITY_WORD[n - 1] : '')

  if (part === 'list') return urges.length === 0 ? (
    <Empty>Nothing logged yet. Ride one out and it lands here.</Empty>
  ) : (<>
        <ul className="space-y-1.5">
          {list.shown.map((u) => (
            <li key={u.id} className="@container/urge group rounded-card bg-ink-2 px-2.5 py-1.5 text-body">
              {/* `flex-wrap`, and the name does NOT truncate.

                  The clip gate caught this the moment the card moved out of
                  the act: five triggers were cut on a 390px phone, worst
                  "Doomscrolling" showing 48px of the 101px it needs — a name
                  the whole row is about, lost to a date and two buttons
                  sharing one line. The row wraps instead, so the second line
                  is the timestamp rather than a guess at what the word was. */}
              {phone ? (
                /* ON A PHONE, ONE LINE (COD-552): the name and score left, the
                   day over its time right, × as a trailing 44px target. The
                   desktop row below wrapped here — "Doomscrolling 2/5 · Fri,
                   Oct 30 · 10:10 PM · Edit" filled 390px and put × alone on a
                   second line. The row itself is the edit (iOS: tap a row to
                   open it), so "Edit" stops costing width and stays named. */
                <div className="urge-row">
                  <button
                    type="button"
                    className="urge-row-main"
                    onClick={() => setEditing(u.id)}
                    aria-haspopup="dialog"
                  >
                    <span className="sr-only">Edit </span>
                    <Icon as={HandFist} size="sm" style={{ color: onRaised(u.outcome === 'followed' ? 'peach' : 'green') }} className="shrink-0" />
                    <span className="min-w-0 flex-1 text-fg-1">
                      {nameOf(u)}
                      {u.intensity && <span className="text-label text-fg-2">, {strength(u.intensity)}</span>}
                    </span>
                    <span className="urge-row-when">
                      <span>{prettyDay(u.date)}</span>
                      {fmtTime(u.at) && <span>{fmtTime(u.at)}</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="urge-row-del"
                    onClick={() => remove(u)}
                    aria-label={`Delete the urge on ${prettyDay(u.date)}`}
                  ><Icon as={Trash} size="sm" /></button>
                </div>
              ) : (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Icon as={HandFist} size="sm" style={{ color: onRaised(u.outcome === 'followed' ? 'peach' : 'green') }} className="shrink-0" />
                <span className="min-w-0 text-fg-1">{nameOf(u)}</span>
                {situationOf(u) && <span className="min-w-0 text-label text-fg-2">{situationOf(u)}</span>}
                {u.intensity && <span className="shrink-0 text-label text-fg-2">{strength(u.intensity)}</span>}
                <span className="ml-auto shrink-0 text-label text-fg-2">
                  {prettyDay(u.date)}{fmtTime(u.at) ? ` · ${fmtTime(u.at)}` : ''}
                </span>
                {/* ONE LABELLED EDIT on a desktop row (round two). Delete moved
                    inside the opened item and offers Undo for ten seconds
                    (`removeUrge` is `removeWithUndo`), so it no longer asks. */}
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => setEditing(editing === u.id ? null : u.id)}
                  aria-expanded={editing === u.id}
                  aria-label={editing === u.id
                    ? `Close the editor for the urge on ${prettyDay(u.date)}`
                    : `Edit the urge on ${prettyDay(u.date)}`}
                  className="shrink-0"
                >{editing === u.id ? 'Close' : 'Edit'}</Button>
              </div>
              )}

              {!phone && editing === u.id && (<>
                {editor(u)}
                <Button variant="ghost" size="lg" className="mt-2" onClick={() => { setEditing(null); removeUrge(u.id) }}>
                  Delete this urge
                </Button>
              </>)}
            </li>
          ))}
        </ul>
        <ShowMore list={list} />
        {phone && (
          <Sheet open={!!open} onOpenChange={(o) => { if (!o) setEditing(null) }}
            title={open ? `Edit ${nameOf(open)}` : 'Edit urge'}
            description={open ? `${prettyDay(open.date)}${fmtTime(open.at) ? `, ${fmtTime(open.at)}` : ''}` : undefined}>
            {open && editor(open)}
          </Sheet>
        )}
  </>)

  return (
    <Card
      band
      collapsible
      title={<span className="inline-flex items-center gap-2"><Icon as={HandFist} size="sm" style={{ color: onRaised('green') }} /> Urges you logged</span>}
      subtitle={urges.length ? `${urges.length} logged · what helped, and when they came` : 'What helped, and when they came'}
    >
      {/* THE TWO TALLIES FIRST — they are the finding, the list is the
          evidence. Both were in the act, under the form that produces them. */}
      {techRank.length > 0 && (
        <div className="mb-2 rounded-card bg-ink-2 p-2.5 text-label">
          <div className="mb-1 text-fg-1">
            {techTop.length > 1 ? 'Most-used, tied: ' : 'Most-used technique: '}
            <span className="font-medium" style={{ color: onRaised('teal') }}>{tiedLabel(techTop.map((t) => TECH_LABEL[t.technique]))}</span>{phone ? `, ${techTop[0].count} times` : ` · ${techTop[0].count}×`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {techRank.map((t) => <Pill key={t.technique} tone="muted">{TECH_LABEL[t.technique]} {t.count}</Pill>)}
          </div>
        </div>
      )}
      {haltRank.length > 0 && (
        <div className="mb-2 rounded-card bg-ink-2 p-2.5 text-label">
          <div className="mb-1 text-fg-1">
            HALT pattern: <span className="font-medium" style={{ color: onRaised('peach') }}>{tiedLabel(haltTop.map((h) => h.label))}</span>
            {phone
              ? `${haltTop.length > 1 ? ', tied on ' : ' most often, '}${haltTop[0].count} times`
              : <>{haltTop.length > 1 ? ' tied on ' : ' most often · '}{haltTop[0].count}×</>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {haltRank.map((h) => <Pill key={h.state} tone="muted">{h.label} {h.count}</Pill>)}
          </div>
        </div>
      )}

      {urges.length === 0 && <Empty>Nothing logged yet. Ride one out and it lands here.</Empty>}

      {before > 0 && (
        <p className="mt-2 text-label text-fg-2">{phone ? `${before} more` : `+ ${before}`} logged before dated entries existed.</p>
      )}
    </Card>
  )
}
