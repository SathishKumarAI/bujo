import { useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Feeling } from '../../lib/cycleDay'
import { monthDay } from '../../lib/cycleDay'
import {
  SHOWN, bleedDays, cellWords, daysWith, findPattern, flowOf, type CompareRow, type Flow,
} from '../../lib/cycleCompare'
import { FILL } from './marks'

/** Bar height in px for each amount; spotting is a sliver, an unknown amount is medium. */
const BAR: Record<Flow, number> = { spotting: 6, light: 14, medium: 28, bleeding: 28, heavy: 46 }

/**
 * COMPARE YOUR CYCLES · one row per cycle, lined up by cycle day, newest first.
 *
 * Owns: the feeling picker, the answer sentence, the rows (bar height by
 * amount, a dot for the chosen feeling), "more", leaving a cycle out, the
 * readout in words, and "Show as a table". Does not own the rule
 * (`lib/cycleCompare.ts`) or the printed page (`DoctorPrint.tsx`).
 *
 * Every row is one keyboard stop: the arrow keys move along its days and the
 * line under the chart says the day in words. A pointer does the same. The
 * row width follows the longest cycle shown, so a 40-day cycle fits.
 * A phone draws the sentence and the table, not the bars.
 */
export function CompareCycles({ rows, feelings, leftOut, onLeaveOut, phone, children }: {
  rows: CompareRow[]
  feelings: Feeling[]
  leftOut: string[]
  onLeaveOut: (start: string, out: boolean) => void
  phone: boolean
  /** Print for my doctor, beside Show as a table. */
  children?: ReactNode
}) {
  const [pick, setPick] = useState(feelings[0]?.id)
  const [all, setAll] = useState(false)
  const [table, setTable] = useState(false)
  const [cursor, setCursor] = useState<{ row: number; day: number } | null>(null)
  const f = feelings.find((x) => x.id === pick) ?? feelings[0]
  const pattern = findPattern(rows, f, leftOut)
  const shown = all ? rows : rows.slice(0, SHOWN + 1)
  const cols = Math.max(28, ...shown.map((r) => r.length))
  const ticks = [1, 7, 14, 21, 28, 35, 42, 49, 56].filter((t) => t <= cols)
  const name = (r: CompareRow) => (r.current ? 'This cycle' : `Cycle from ${monthDay(r.start)}`)
  const readout = cursor && shown[cursor.row]
    ? `${name(shown[cursor.row])}, day ${cursor.day}: ${cellWords(shown[cursor.row].entries[cursor.day - 1], f)}`
    : 'Point at a day, or reach a row with the keyboard and use the arrow keys, to read it.'

  const onKey = (i: number, r: CompareRow) => (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const at = cursor?.row === i ? cursor.day : 0
    const day = e.key === 'Home' ? 1 : e.key === 'End' ? r.length
      : Math.min(r.length, Math.max(1, at + (e.key === 'ArrowRight' ? 1 : -1)))
    setCursor({ row: i, day })
  }

  return (
    <section aria-labelledby="cycle-compare" className="@container/cmp border-t-[3px] border-fg-1 pt-4">
      <h2 id="cycle-compare" className="text-title font-bold text-fg-1">Compare your cycles</h2>
      <div role="group" aria-label="Show" className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span className="text-body text-fg-2" aria-hidden="true">Show</span>
        {feelings.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === f.id} onClick={() => setPick(x.id)}
            className={`min-h-11 border-b-4 text-body ${x.id === f.id ? 'border-primary font-bold text-sec-text' : 'border-transparent text-fg-1 hover:text-sec-text'}`}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="mt-4 max-w-[44ch] text-heading font-bold text-fg-1">{pattern.text}</p>

      {!phone && (
        <>
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-3 @min-[40rem]/cmp:grid-cols-[11rem_minmax(0,1fr)]">
            {shown.map((r, i) => {
              const out = leftOut.includes(r.start)
              const felt = new Set(daysWith(r, f))
              return (
                <div key={r.start} className="contents">
                  <div className="flex items-baseline justify-between gap-3 @min-[40rem]/cmp:block">
                    <p className="text-body font-bold text-fg-1">{r.current ? 'This cycle' : monthDay(r.start)}</p>
                    <p className="text-label text-fg-2">
                      {r.current ? `day ${r.length} so far` : `${r.length} days`}{out ? ', left out' : ''}
                    </p>
                    {!r.current && (
                      <button type="button" onClick={() => onLeaveOut(r.start, !out)}
                        className="min-h-11 text-label text-sec-text underline underline-offset-4">
                        {out ? 'Put back' : 'Leave out'}
                      </button>
                    )}
                  </div>
                  <div
                    tabIndex={0}
                    role="group"
                    aria-roledescription="cycle row"
                    aria-label={`${name(r)}: ${r.current ? `day ${r.length} so far` : `${r.length} days`}, bleeding on ${bleedDays(r)} days, ${f.label.toLowerCase()} on ${felt.size ? `days ${[...felt].join(', ')}` : 'no days'}${out ? ', left out of the pattern' : ''}. Use the arrow keys to read each day.`}
                    onKeyDown={onKey(i, r)}
                    onBlur={() => setCursor(null)}
                    className={`grid self-center gap-px ${out ? 'opacity-60' : ''}`}
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: cols }, (_, d) => {
                      const has = d < r.length
                      const fl = has ? flowOf(r.entries[d]) : null
                      const on = cursor?.row === i && cursor.day === d + 1
                      return (
                        <div key={d} aria-hidden="true"
                          onPointerEnter={() => has && setCursor({ row: i, day: d + 1 })}
                          onClick={() => has && setCursor({ row: i, day: d + 1 })}
                          className={`relative h-12 ${has ? 'bg-ink-2' : r.current ? 'border-b-2 border-dotted border-line-strong' : ''} ${on ? 'z-10 shadow-[0_0_0_2px_var(--color-fg-1)]' : ''}`}>
                          {fl && <i className={`absolute inset-x-0 bottom-0 ${FILL.bleed}`} style={{ height: BAR[fl] }} />}
                          {felt.has(d + 1) && <i className="cyc-dot cyc-dot-top" />}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            <span aria-hidden="true" className="hidden @min-[40rem]/cmp:block" />
            <div aria-hidden="true" className="relative h-6 text-label text-fg-2">
              {ticks.map((t) => (
                <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0" style={{ left: `${((t - 0.5) / cols) * 100}%` }}>
                  {t === 1 ? 'Day 1' : t}
                </span>
              ))}
            </div>
          </div>
          <p role="status" className="mt-3 min-h-7 text-body text-fg-2">{readout}</p>
          <ul className="mt-2 flex flex-wrap gap-x-7 gap-y-2 text-label text-fg-1" aria-label="Key for the cycle rows">
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="flex h-6 items-end gap-1">
                {[3, 7, 14, 22].map((h) => <i key={h} className={`block w-2 ${FILL.bleed}`} style={{ height: h }} />)}
              </span>
              Spotting, light, medium, heavy bleeding
            </li>
            <li className="flex items-center gap-2"><i aria-hidden="true" className="cyc-dot" />{f.label}</li>
          </ul>
        </>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-7 gap-y-1">
        {rows.length > SHOWN + 1 && !phone && (
          <button type="button" onClick={() => setAll(!all)} className="min-h-11 font-bold text-sec-text underline underline-offset-4">
            {all ? 'Show fewer cycles' : `Show all ${rows.length} cycles`}
          </button>
        )}
        <button type="button" aria-expanded={table} aria-controls="cycle-compare-table" onClick={() => setTable(!table)}
          className="min-h-11 font-bold text-sec-text underline underline-offset-4">
          {table ? 'Hide the table' : 'Show as a table'}
        </button>
        {children}
      </div>

      {table && (
        <div id="cycle-compare-table" className="mt-3 overflow-x-auto">
          <table className="text-body text-fg-1">
            <caption className="sr-only">Your cycles, newest first</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 pr-6 font-bold">Cycle began</th>
                <th className="py-2 pr-6 font-bold">Length</th>
                <th className="py-2 pr-6 font-bold">Days of bleeding</th>
                <th className="py-2 pr-6 font-bold">{f.label}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = daysWith(r, f)
                return (
                  <tr key={r.start} className="border-b border-line align-top">
                    <td className="py-2 pr-6">{monthDay(r.start)}{leftOut.includes(r.start) ? ' (left out)' : ''}</td>
                    <td className="py-2 pr-6">{r.current ? `Day ${r.length} so far` : `${r.length} days`}</td>
                    <td className="py-2 pr-6">{bleedDays(r)}</td>
                    <td className="py-2 pr-6">{d.length ? `Days ${d.join(', ')}` : 'None'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
