import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { CyclePoint } from '../../lib/types'
import { monthDay } from '../../lib/cycleDay'
import { CYCLE_CAUTION_LINE } from '../../lib/cycleGuide'
import { SHOWN, bleedDays, feelingSummary, flowSummary, type CompareRow } from '../../lib/cycleCompare'
import { padsSummary } from '../../lib/cyclePads'

/** What the printed file is called. It says nothing about cycles (privacy, Part 4). */
export const PRINT_TITLE = 'Summary for my doctor'

/**
 * PRINT FOR MY DOCTOR · one page.
 *
 * Owns: the button, the "add sex and notes" tick box, and the printed page:
 * the cycle in progress and the last six full cycles with their lengths, the days and amount of bleeding,
 * the pads or tampons counted on heavy days (when any were), and the feelings; sex and notes only when ticked; the questions for the
 * doctor; and the caution line. Does not own the numbers (`lib/cycleCompare.ts`).
 *
 * The page is rendered into `body` and only `cyc-print` prints while
 * `body.cyc-printing` is set (`styles/cycle.css`). The document title, which
 * a browser uses as the file name, is "Summary for my doctor" while printing.
 */
export function DoctorPrint({ rows, questions }: { rows: CompareRow[]; questions: string[] }) {
  const [extra, setExtra] = useState(false)
  // The cycle in progress, then the six full cycles Compare and Coming up count.
  const last = [...rows.filter((r) => r.current), ...rows.filter((r) => !r.current).slice(0, SHOWN)]
  // The pads column only when a shown cycle has a count (`CyclePoint.pads`).
  const pads = last.some((r) => padsSummary(r) != null)
  const print = () => {
    const title = document.title
    document.title = PRINT_TITLE
    document.body.classList.add('cyc-printing')
    const done = () => {
      document.body.classList.remove('cyc-printing')
      document.title = title
      window.removeEventListener('afterprint', done)
    }
    window.addEventListener('afterprint', done)
    window.print()
  }
  return (
    <>
      <button type="button" onClick={print} className="min-h-11 font-bold text-sec-text underline underline-offset-4">
        Print for my doctor
      </button>
      <label className="flex min-h-11 items-center gap-3 text-body text-fg-1">
        <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-primary)]" checked={extra} onChange={(e) => setExtra(e.target.checked)} />
        Add sex and notes to the printed page
      </label>
      {createPortal(
        <div className="cyc-print" data-testid="doctor-print">
          <h1 style={{ fontSize: '18pt', fontWeight: 700 }}>{PRINT_TITLE}</h1>
          <p><b style={{ fontWeight: 700 }}>{CYCLE_CAUTION_LINE.strong}</b> {CYCLE_CAUTION_LINE.rest}</p>
          <table style={{ borderCollapse: 'collapse', marginTop: '12pt', width: '100%' }}>
            <thead>
              <tr>{['Cycle began', 'Length', 'Days of bleeding', 'Amount', ...(pads ? ['Pads or tampons'] : []), 'Feelings'].map((h) => <th key={h} style={cell(true)}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {last.map((r) => (
                <tr key={r.start}>
                  <td style={cell()}>{monthDay(r.start)}, {r.start.slice(0, 4)}</td>
                  <td style={cell()}>{r.current ? `${r.length} days so far` : `${r.length} days`}</td>
                  <td style={cell()}>{bleedDays(r)}</td>
                  <td style={cell()}>{flowSummary(r)}</td>
                  {pads && <td style={cell()}>{padsSummary(r) ?? 'not counted'}</td>}
                  <td style={cell()}>{feelingSummary(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {extra && (
            <>
              <h2 style={{ fontSize: '13pt', fontWeight: 700, marginTop: '12pt' }}>Sex and notes</h2>
              <ul>{last.flatMap((r) => r.entries.filter(Boolean).flatMap((e) => extraLines(e!))).map((l) => <li key={l}>{l}</li>)}</ul>
            </>
          )}
          {questions.length > 0 && (
            <>
              <h2 style={{ fontSize: '13pt', fontWeight: 700, marginTop: '12pt' }}>Questions for my doctor</h2>
              <ul>{questions.map((q) => <li key={q}>{q}</li>)}</ul>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}

const cell = (head = false) => ({ textAlign: 'left' as const, padding: '4pt 8pt 4pt 0', borderBottom: '1px solid', fontWeight: head ? 700 : 400, verticalAlign: 'top' as const })

function extraLines(e: CyclePoint): string[] {
  const out: string[] = []
  if (e.intimacy) out.push(`${monthDay(e.date)}: sex, ${e.intimacy}`)
  if (e.note?.trim()) out.push(`${monthDay(e.date)}: ${e.note.trim()}`)
  return out
}
