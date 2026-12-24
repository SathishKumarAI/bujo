import { CaretLeft, CaretRight } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { addDays, fromISODay, monthDays, prettyMonth, weekdayLabels, ymOf } from '../../lib/date'
import { longDay } from '../../lib/cycleDay'

/** The five things a calendar day can show, and nothing else. */
export interface DayMarks {
  period: boolean
  expected: boolean
  fertile: boolean
  felt: boolean
}

/**
 * THE MONTH, on the right of the Cycle page.
 *
 * Owns: the month grid, its five marks (period, expected period, fertile day,
 * a feeling, today), the shown-day outline, and the key. Does not own which
 * day has which mark (`views/Cycle.tsx` decides from the log and the
 * estimates) or the day's words below it.
 *
 * Every mark is in the key and in each day's name, so no mark is color alone
 * and none is unexplained. The old marks (mucus and test glyphs, spotting
 * outlines, "no period" circles) are gone from the calendar; pressing a day
 * says everything on it in words.
 */
export function CycleMonth({ ym, today, shown, weekStart, marks, onShow, onMonth, keyFor }: {
  ym: string
  today: string
  /** The day whose entry is in words below. */
  shown: string
  weekStart: 0 | 1
  marks: (date: string) => DayMarks
  onShow: (date: string) => void
  onMonth: (ym: string) => void
  /** Which estimate marks this person's track draws, for the key. */
  keyFor: { expected: boolean; fertile: boolean }
}) {
  const days = monthDays(ym)
  const lead = (fromISODay(days[0]).getDay() - weekStart + 7) % 7
  const shift = (n: number) => onMonth(ymOf(addDays(n < 0 ? days[0] : days[days.length - 1], n)))

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="cycle-month" className="text-title font-bold text-fg-1">{prettyMonth(ym)}</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="grid size-11 place-items-center rounded-control text-fg-1 hover:bg-ink-2">
            <Icon as={CaretLeft} size="sm" />
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid size-11 place-items-center rounded-control text-fg-1 hover:bg-ink-2">
            <Icon as={CaretRight} size="sm" />
          </button>
        </div>
      </div>
      <div role="group" aria-labelledby="cycle-month" className="grid grid-cols-7 gap-1">
        {weekdayLabels(weekStart).map((w, i) => (
          <span key={i} aria-hidden="true" className="pb-1 text-center text-label text-fg-2">{w.charAt(0)}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} aria-hidden="true" />)}
        {days.map((d) => {
          const m = marks(d)
          const later = d > today
          const name = [
            longDay(d), d === today && 'today', m.period && 'period', m.expected && 'period expected',
            m.fertile && 'fertile day, estimate', m.felt && 'felt something',
          ].filter(Boolean).join(', ')
          const cls = ['cyc-day h-12 rounded-control border-2 border-transparent text-center text-body sm:h-14',
            m.period && 'is-period', m.expected && 'is-expected', m.fertile && 'is-fertile', m.felt && 'is-felt',
            d === today && 'is-today', d === shown && 'is-shown',
            later ? 'text-fg-2' : 'text-fg-1 hover:border-line-strong',
          ].filter(Boolean).join(' ')
          return (
            <button key={d} type="button" className={cls} aria-label={name} aria-pressed={d === shown}
              disabled={later} onClick={() => onShow(d)}>
              {Number(d.slice(8))}
            </button>
          )
        })}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2 text-label text-fg-1 min-[26rem]:grid-cols-2" aria-label="Key">
        <li className="flex items-center gap-3"><i aria-hidden="true" className="cyc-day is-period inline-block h-5 w-6 shrink-0 rounded-[3px]" />Period</li>
        {keyFor.expected && <li className="flex items-center gap-3"><i aria-hidden="true" className="cyc-day is-expected inline-block h-5 w-6 shrink-0 rounded-[3px]" />Period expected</li>}
        {keyFor.fertile && <li className="flex items-center gap-3"><i aria-hidden="true" className="cyc-key-fertile relative inline-block h-5 w-6 shrink-0" />Fertile days, estimate</li>}
        <li className="flex items-center gap-3"><i aria-hidden="true" className="cyc-dot mx-2 shrink-0" />Felt something</li>
        <li className="flex items-center gap-3"><i aria-hidden="true" className="inline-block h-5 w-6 shrink-0 rounded-[3px] shadow-[inset_0_0_0_2px_var(--color-fg-1)]" />Today</li>
        <li className="flex items-center gap-3"><i aria-hidden="true" className="inline-block h-5 w-6 shrink-0 rounded-[3px] outline outline-[3px] outline-offset-[-3px] outline-primary" />Day shown below</li>
      </ul>
    </div>
  )
}
