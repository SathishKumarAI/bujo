import { useState } from 'react'
import { monthDay } from '../../lib/cycleDay'
import { VAR } from './marks'

export interface TempPoint {
  day: number
  date: string
  temp?: number
  /** "Short night, illness, alcohol or travel": drawn hollow, left out of the line. */
  disturbed?: boolean
  lh?: string
}

/**
 * TEMPERATURE THIS CYCLE · one line, broken where a morning is missing.
 *
 * Owns: the chart and its table. Does not own the finding (`lib/ovulation.ts`
 * and the sentence above it in `views/Cycle.tsx`).
 *
 * The line joins only next-day readings: a missing or flagged morning breaks
 * it, never a straight line across the gap. Flagged readings are hollow dots.
 * The fertile days are shaded and named, a positive or peak test is a named
 * line, and the coverline is a named dashed line. Every dot is a keyboard
 * stop and says its day in words; "Show as a table" holds the same numbers.
 */
export function TempChart({ points, unit, fertile, coverline, phone = false }: {
  points: TempPoint[]
  unit: 'F' | 'C'
  /** Cycle days, inclusive. */
  fertile: { from: number; to: number } | null
  coverline: number | null
  /** A phone draws no chart, only the table (a phone logs, a desktop reads). */
  phone?: boolean
}) {
  const [read, setRead] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const temps = points.filter((p) => p.temp != null).map((p) => p.temp!)
  if (temps.length === 0) return <p className="text-body text-fg-2">No morning temperature written down this cycle yet.</p>

  const W = 960, H = 260, L = 72, R = 16, T = 30, B = 40
  const span = Math.max(28, points.length)
  const step = unit === 'F' ? 0.5 : 0.25
  const lo = Math.floor((Math.min(...temps) - step / 2) / step) * step
  const hi = Math.ceil((Math.max(...temps) + step / 2) / step) * step
  const x = (d: number) => L + ((d - 1) / (span - 1)) * (W - L - R)
  const y = (t: number) => T + ((hi - t) / (hi - lo)) * (H - T - B)
  const grid: number[] = []
  for (let t = lo; t <= hi + 1e-9; t += step) grid.push(Math.round(t * 100) / 100)
  const used = points.filter((p) => p.temp != null && !p.disturbed)
  let path = ''
  used.forEach((p, i) => { path += `${i && p.day - used[i - 1].day === 1 ? 'L' : 'M'}${x(p.day)} ${y(p.temp!)}` })
  const tests = points.filter((p) => p.lh === 'positive' || p.lh === 'peak')
  const words = (p: TempPoint) => `${monthDay(p.date)}, day ${p.day}: ${p.temp != null ? `${p.temp} °${unit}` : 'no reading'}${p.disturbed ? ', left out (short night, illness, alcohol or travel)' : ''}${p.lh === 'peak' || p.lh === 'positive' ? `, ovulation test ${p.lh}` : ''}`

  return (
    <div>
      {!phone && <>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="group" aria-label={`Morning temperature by day of this cycle, ${used.length} readings used`}>
        {fertile && (
          <g aria-hidden="true">
            <rect x={x(fertile.from) - 8} y={T - 22} width={x(fertile.to) - x(fertile.from) + 16} height={H - B - T + 22} fill={VAR.fertile} fillOpacity={0.14} />
            <text x={x(fertile.from) - 4} y={T - 8} className="fill-fg-1 text-[15px]">Fertile days, estimate</text>
          </g>
        )}
        {grid.map((t) => (
          <g key={t} aria-hidden="true">
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
            <text x={L - 10} y={y(t) + 5} textAnchor="end" className="fill-fg-2 text-[14px]">{t.toFixed(1)}°</text>
          </g>
        ))}
        {coverline != null && coverline >= lo && coverline <= hi && (
          <g aria-hidden="true">
            <line x1={L} x2={W - R} y1={y(coverline)} y2={y(coverline)} stroke="var(--color-fg-2)" strokeDasharray="6 5" />
            <text x={W - R} y={y(coverline) - 6} textAnchor="end" className="fill-fg-2 text-[14px]">Coverline</text>
          </g>
        )}
        {tests.map((p, i) => {
          // A test the day after another drops its label a line, so two never overlap.
          const low = i > 0 && p.day - tests[i - 1].day < 3 && i % 2 === 1
          return (
            <g key={`t${p.day}`} aria-hidden="true">
              {/* Baselines a full line below the "Fertile days" label at T - 8 (measured: T + 8 overlapped it by 5px). */}
              <line x1={x(p.day)} x2={x(p.day)} y1={T + (low ? 40 : 22)} y2={H - B} stroke="var(--color-fg-1)" strokeWidth={2} />
              <text x={x(p.day)} y={T + (low ? 34 : 16)} textAnchor={low ? 'start' : 'end'} className="fill-fg-1 text-[14px]">{p.lh === 'peak' ? 'Peak test' : 'Positive test'}</text>
            </g>
          )
        })}
        <path d={path} fill="none" stroke="var(--color-primary)" strokeWidth={2.5} aria-hidden="true" />
        {points.filter((p) => p.temp != null).map((p) => (
          <circle key={p.day} cx={x(p.day)} cy={y(p.temp!)} r={6} tabIndex={0} role="img" aria-label={words(p)}
            fill={p.disturbed ? 'var(--color-card)' : 'var(--color-primary)'} stroke="var(--color-primary)" strokeWidth={2.5}
            className="outline-none focus-visible:stroke-fg-1 focus-visible:[stroke-width:4]"
            onPointerEnter={() => setRead(words(p))} onFocus={() => setRead(words(p))} onClick={() => setRead(words(p))} />
        ))}
        {[1, 7, 14, 21, 28, 35, 42].filter((d) => d <= span).map((d) => (
          <text key={d} x={x(d)} y={H - 12} textAnchor={d === 1 ? 'start' : 'middle'} className="fill-fg-2 text-[14px]" aria-hidden="true">{d === 1 ? 'Day 1' : d}</text>
        ))}
      </svg>
      <p role="status" className="mt-2 min-h-7 text-body text-fg-2">{read ?? 'Point at a dot, or reach it with the keyboard, to read it.'}</p>
      <ul className="mt-1 flex flex-wrap gap-x-7 gap-y-1 text-label text-fg-1" aria-label="Key for the temperature chart">
        <li className="flex items-center gap-2"><svg aria-hidden="true" width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--color-primary)" /></svg>Reading used</li>
        <li className="flex items-center gap-2"><svg aria-hidden="true" width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--color-card)" stroke="var(--color-primary)" strokeWidth="2" /></svg>Left out: short night, illness, alcohol or travel</li>
        {fertile && <li className="flex items-center gap-2"><i aria-hidden="true" className="inline-block h-3.5 w-5 bg-[color-mix(in_oklab,var(--cyc-fertile)_14%,transparent)]" />Fertile days, estimate</li>}
        {tests.length > 0 && <li className="flex items-center gap-2"><i aria-hidden="true" className="inline-block h-4 w-0.5 bg-fg-1" />Ovulation test, positive or peak</li>}
        {coverline != null && <li className="flex items-center gap-2"><i aria-hidden="true" className="inline-block w-5 border-t-2 border-dashed border-fg-2" />Coverline</li>}
      </ul>
      </>}
      <button type="button" aria-expanded={table} aria-controls="cycle-temp-table" onClick={() => setTable(!table)}
        className="mt-2 min-h-11 font-bold text-sec-text underline underline-offset-4">
        {table ? 'Hide the table' : 'Show as a table'}
      </button>
      {table && (
        <div id="cycle-temp-table" className="mt-3 overflow-x-auto">
          <table className="text-body text-fg-1">
            <caption className="sr-only">Morning temperature, this cycle</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 pr-6 font-bold">Day</th><th className="py-2 pr-6 font-bold">Date</th>
                <th className="py-2 pr-6 font-bold">Temperature</th><th className="py-2 pr-6 font-bold">Note</th>
              </tr>
            </thead>
            <tbody>
              {points.filter((p) => p.temp != null || p.lh === 'peak' || p.lh === 'positive').map((p) => (
                <tr key={p.day} className="border-b border-line">
                  <td className="py-2 pr-6">{p.day}</td>
                  <td className="py-2 pr-6">{monthDay(p.date)}</td>
                  <td className="py-2 pr-6">{p.temp != null ? `${p.temp} °${unit}` : 'No reading'}</td>
                  <td className="py-2 pr-6">{[p.disturbed && 'Left out', (p.lh === 'peak' || p.lh === 'positive') && `Ovulation test ${p.lh}`, fertile && p.day >= fertile.from && p.day <= fertile.to && 'Fertile day, estimate'].filter(Boolean).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
