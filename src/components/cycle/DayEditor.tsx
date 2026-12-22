import { ChipPick, type ChipTone } from '../ui/quickpick'
import { Seg } from '../ui/seg'
import { Input } from '../ui'
import { prettyDay, todayISO } from '../../lib/date'
import { NO_PERIOD } from '../../lib/cycleInsights'
import { CHIP_FIELDS } from './dayFields'
import type { CyclePoint } from '../../lib/types'
import { glossaryTerm } from '../../lib/glossary'
import { FLAGS, FLAG_COLOR, FLAG_NAME } from './flags'
import { CheckRow } from '../ui/checkbox'
import { cat } from '../../lib/colors'
import { useDevice } from '../shell/device'

/**
 * The one place on the page that writes. Zone 2 of the contract.
 *
 * One editor for the selected day, never thirty copies of the controls down
 * the month. A temperature, five flags and a drive rating are the whole
 * interaction this page has.
 *
 * ── The three things that were wrong with it ─────────────────────────────
 *
 * Reported as *"these inputs are really bad and they're looking too ugly"*,
 * and there were three distinct faults under that.
 *
 * **1 · The temperature had no label and no unit.** It was a `w-24` number
 * box whose only unit was a `°F` PLACEHOLDER — which disappears the moment a
 * number is typed, so the field showed `97.95` of nothing. It is the single
 * most important input on this page (every chart, the shift, the coverline
 * and the phase confidence are built from it) and it was the one control
 * presented as a stray form field.
 *
 * **2 · The five flags were hand-rolled**, with inline `cat()` fills and an
 * `onAccent()` foreground — the "hand-rolling a control the app already has"
 * trap in CLAUDE.md, which this very file's Drive comment cites for the row
 * directly below it. `ChipPick` already carries the pill radius, the per-tone
 * selected state, the `active:scale-95` press, a real `<fieldset>`/`<legend>`
 * and draw-short/announce-long naming. The row needed `mauve` and `maroon`,
 * which is why it was forked in the first place; those are in the primitive
 * now rather than re-solved here.
 *
 * **3 · A number input and five toggles shared one unlabelled `flex-wrap`
 * row.** Two different kinds of control, no legend on either, wrapping into
 * each other at narrow widths. They are two questions and they read as one
 * pile.
 *
 * ── What the hue still means ─────────────────────────────────────────────
 *
 * The flag's colour is its identity across four surfaces, so it survives the
 * move: `options[].tone` carries it per chip. What changes is the idiom — a
 * solid fill with a computed neutral becomes the app's calibrated
 * border-plus-wash, which is the one `ChipPick` solves for every theme.
 */
export function DayEditor({ date, entry, unit, cycleDay, onTemp, onToggleFlag, onDrive, onPatch, onClear }: {
  date: string
  entry: CyclePoint | undefined
  /** 'F' or 'C'. */
  unit: string
  /**
   * 1-based cycle day for `date`, or null before the first period.
   *
   * It used to be printed on all 31 rows of the month list, which is where
   * the density that list died of came from. "The 18th" is a calendar fact
   * and "day 20" is the one that means something here — but only for the day
   * you are looking at, so it is drawn once, beside that day's own name.
   */
  cycleDay?: number | null
  onTemp: (temp: number | undefined) => void
  onToggleFlag: (flag: string) => void
  /** `undefined` clears the rating — an unrated day is not a day rated 1. */
  onDrive: (drive: number | undefined) => void
  /** Writes the bleeding answer and the flow together, as one change. */
  onPatch: (patch: Partial<CyclePoint>) => void
  /** Take the whole day off the log. Absent where nothing can be cleared. */
  onClear?: () => void
}) {
  /* LOCAL day, not `toISOString()`: that is the UTC date, so from the evening
     on (west of Greenwich) the "today" pill sat on tomorrow's row. */
  const today = todayISO()
  const flags = entry?.flags ?? []
  const phone = useDevice() === 'mobile'
  const bleed = BLEED.find((b) => flags.includes(b)) ?? null
  /** One answer to "bleeding today?"; pressing the current one clears it. Flow
   *  only means something on a period day, so it goes when the answer moves. */
  const answer = (b: Bleed) => {
    const next = b === bleed ? null : b
    onPatch({
      flags: [...flags.filter((f) => !(BLEED as readonly string[]).includes(f)), ...(next ? [next] : [])],
      ...(next !== 'period' ? { flow: undefined } : {}),
    })
  }
  const others = FLAGS.filter((f) => !(BLEED as readonly string[]).includes(f))

  return (
    <div className="rounded-card bg-ink-2 p-3">
      <p className="mb-3 flex flex-wrap items-baseline gap-x-2 text-body font-medium text-fg-1">
        {prettyDay(date)}
        {cycleDay != null && (
          <span className="num text-label font-normal text-fg-2">day {cycleDay}</span>
        )}
        {date === today && (
          /* A quiet pill rather than a grey word: "today" is a state of the
             thing being edited, and the rest of this app draws a state as a
             pill. */
          <span className="rounded-pill border border-line px-2 py-0.5 text-label font-normal text-fg-2">today</span>
        )}
      </p>

      {/* THE TEMPERATURE, LABELLED, WITH THE UNIT ALWAYS DRAWN.
          The unit lives beside the field, not inside it as a placeholder that
          vanishes on the first keystroke. `text-heading` and `num` because
          this is the page's primary measurement and it was rendering at the
          same weight as a chip's caption. */}
      {/* Side by side — the label left, the field and unit right, one row
          like every other row in the log. Phone first (COD-533), then desktop
          on the owner's ask: a stacked label spent a line on a 424px column. */}
      <label className="flex items-center gap-3">
        <span className="text-body font-medium text-fg-1">Waking temperature</span>
        <span className="ml-auto flex items-center gap-2">
          <Input
            type="number"
            step="0.1"
            inputMode="decimal"
            value={entry?.temp ?? ''}
            onChange={(e) => onTemp(e.target.value ? Number(e.target.value) : undefined)}
            placeholder="—"
            aria-label={`Waking temperature on ${prettyDay(date)}, degrees ${unit}`}
            className="num min-h-11 w-28 py-1.5 text-heading"
          />
          <span className="num text-body text-fg-2">°{unit}</span>
        </span>
      </label>

      {/* THE FLAGS, as the app's own chip row.
          `multi` because several are true at once — a day can be a period day
          with cramps — and `aria-pressed` already says "toggle". The `name`
          carries the glossary expansion, so "pms" announces as "PMS —
          Premenstrual syndrome"; the chip cannot carry an ⓘ, because a button
          inside a button is invalid markup and unusable with a keyboard. A
          flag with no glossary entry keeps its bare name rather than
          inventing one. */}
      {/* BLEEDING TODAY · one answer of three, or none.
          It was two checkboxes among five symptoms, so a day could say "period"
          and could never say "no period": an unticked box is also what a day
          nobody answered looks like. `no-period` makes that answer a record, and
          a run of them is what tells the calendar the period ended. */}
      {phone ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="w-16 shrink-0 text-body font-medium text-fg-1">Bleeding</span>
          <Seg label="Bleeding today" className="seg-on-card min-w-0 flex-1" value={bleed}
            onChange={(b) => answer(b ?? (bleed as Bleed))} allowNone
            options={BLEED.map((b) => ({ value: b, label: BLEED_LABEL[b] }))} />
        </div>
      ) : (
        <ChipPick className="mt-3" label="Bleeding today" value={bleed} onChange={answer}
          hint="Press the current answer again to clear it"
          options={BLEED.map((b) => ({ value: b, label: BLEED_LABEL[b], tone: BLEED_TONE[b] }))} />
      )}
      {bleed === 'period' && (phone ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="w-16 shrink-0 text-body font-medium text-fg-1">Flow</span>
          <Seg label="Flow" className="seg-on-card min-w-0 flex-1" value={entry?.flow ?? null} allowNone
            onChange={(v) => onPatch({ flow: v ?? undefined })}
            options={FLOW.options.map((o) => ({ value: o.value as Flow, label: o.label }))} />
        </div>
      ) : (
        <ChipPick className="mt-3" label="Flow" tone="red" value={entry?.flow ?? null}
          onChange={(v) => onPatch({ flow: entry?.flow === v ? undefined : v })}
          options={FLOW.options.map((o) => ({ value: o.value as Flow, label: o.label }))} />
      ))}

      {phone ? (
        /* ONE ROW ON A PHONE. At chip size the five need 368px of a 334px
           column (measured) and wrapped 4 + 1; as 13px toggles with 8px sides
           they need ~311px. Same flags, same colours (border when on, `fg-1`
           text — the accent-on-wash trap in CLAUDE.md), 44px tall. At rest an
           outline, not a fill: the log card is `ink-2` already, and an `ink-2`
           toggle on it read as plain words (screenshot). */
        <fieldset className="mt-3">
          <legend className="mb-1.5 text-body font-medium text-fg-1">Other signs</legend>
          <div className="flex gap-1">
            {others.map((f) => {
              const on = flags.includes(f)
              return (
                <button key={f} type="button" aria-pressed={on} title={glossaryTerm(f)?.expansion} onClick={() => onToggleFlag(f)}
                  className="min-h-11 flex-auto rounded-[0.75rem] px-2 text-label font-medium"
                  style={on
                    ? { background: `${cat(FLAG_COLOR[f])}22`, boxShadow: `inset 0 0 0 1.5px ${cat(FLAG_COLOR[f])}`, color: 'var(--color-fg-1)' }
                    : { boxShadow: 'inset 0 0 0 1px var(--color-line-strong)', color: 'var(--color-fg-1)' }}>
                  {f}
                </button>
              )
            })}
          </div>
        </fieldset>
      ) : (
        /* FIVE CHECKBOXES WITH FULL NAMES on a desktop (round two brief).
           A flag records that something happened on a day, which is what a
           checkbox says; the colored outline chips needed a key to read. The
           stored value is still the short key. */
        <fieldset className="mt-3">
          <legend className="mb-1.5 text-body font-semibold text-fg-1">Other signs</legend>
          <div className="grid grid-cols-1 gap-1 @min-[30rem]/act:grid-cols-2">
            {others.map((f) => (
              <CheckRow key={f} checked={flags.includes(f)} onCheckedChange={() => onToggleFlag(f)}>
                {FLAG_NAME[f]}
              </CheckRow>
            ))}
          </div>
        </fieldset>
      )}

      {/* DRIVE · the same segmented track as Mood and Energy.
          It is a SCALE and the flags are booleans, so it is its own row: five
          numbers inside the flag row would read as five more things that are
          either on or off. */}
      {phone ? (
        /* On a phone, Mood's row in the sheet: the name left, five segments
           right, the words in each segment's name instead of two anchor
           lines under the track. Outlined, as the flags above are — the card
           is `ink-2`, the same colour as a bare track. */
        <div className="mt-3 flex items-center gap-3">
          <span className="w-16 shrink-0 text-body font-medium text-fg-1">Drive</span>
          <Seg label="Drive, 1 none to 5 high" className="seg-on-card min-w-0 flex-1"
            value={entry?.drive ?? null} onChange={(n) => onDrive(n ?? undefined)}
            options={DRIVE_SCALE.map((n) => ({ value: n, label: String(n), name: `${n} ${DRIVE_WORDS[n - 1]}` }))} allowNone />
        </div>
      ) : <ChipPick
        className="mt-3"
        label="Drive"
        tone="peach"
        value={entry?.drive ?? null}
        onChange={(n) => onDrive(entry?.drive === n ? undefined : n)}
        scale={{ low: '1 none', high: '5 high', words: DRIVE_WORDS }}
        hint={phone ? undefined : 'Optional — press the current number again to clear it'}
        options={DRIVE_SCALE.map((n) => ({ value: n, label: String(n) }))}
      />}

      {/* THE WAY TO TAKE A DAY BACK. Every field above clears on its own, but
          a day logged by mistake had no way off the log at all
          (docs/USER-CONTROL.md: add without remove is a bug). The caller asks
          first and offers Undo after. */}
      {onClear && entry && (
        <button type="button" onClick={onClear}
          className="mt-3 inline-flex min-h-11 items-center text-body text-fg-2 underline-offset-4 hover:text-fg-1 hover:underline">
          Clear this day
        </button>
      )}
    </div>
  )
}

/** The three answers to "bleeding today?", each a value in `flags`. */
const BLEED = ['period', 'spotting', NO_PERIOD] as const
type Bleed = typeof BLEED[number]
const BLEED_LABEL: Record<Bleed, string> = { period: 'Period', spotting: 'Spotting', [NO_PERIOD]: 'No period' }
const BLEED_TONE: Record<Bleed, ChipTone> = { period: FLAG_COLOR.period, spotting: FLAG_COLOR.spotting, [NO_PERIOD]: 'teal' }
type Flow = NonNullable<CyclePoint['flow']>
/** The flow choices `DayMore` used to hold, read from the one field list. */
const FLOW = CHIP_FIELDS.find((f) => f.key === 'flow')!

/** 1–5, the same self-rating scale the urge log already uses. */
const DRIVE_SCALE = [1, 2, 3, 4, 5] as const
/** What each step means, so "3" is not a rank with nothing attached. */
const DRIVE_WORDS = ['none', 'low', 'some', 'strong', 'high']
