import { useState } from 'react'
import { Card } from '../ui'
import { Sheet } from '../ui/sheet'
import { DAILY_CARDS } from '../../lib/mindsetDaily'

/**
 * "Try today": the day's one thing to do, as one sentence, and the other 364
 * cards behind "All 365 cards" at the top right (round two, "Mind: Mindset").
 *
 * Owns the card and the browsing; which card a date gets is `lib/mindsetDaily`.
 * The quotations moved into the All 365 sheet: on the page they were a second
 * voice beside the principle in the header. Picking a card in the sheet shows
 * its practice here, with "Today's card" to come back (owner, 2026-11-15:
 * every one of the 365 must be reachable).
 */
export function DailyCard({ n: today }: { n: number }) {
  const total = DAILY_CARDS.length
  const [n, setN] = useState(today)
  const [all, setAll] = useState(false)
  const card = DAILY_CARDS[n - 1]
  const link = 'min-h-11 px-1 text-label font-medium text-sec-text hover:underline'

  return (
    <Card
      title={n === today ? 'Try today' : `Card ${n} of ${total}`}
      right={
        <span className="flex flex-wrap items-center gap-x-3">
          {n !== today && <button type="button" className={link} onClick={() => setN(today)}>Today's card</button>}
          <button type="button" className={link} aria-haspopup="dialog" onClick={() => setAll(true)}>All {total} cards</button>
        </span>
      }
      hideInfo
    >
      <p className="text-title leading-snug text-pretty text-fg-1">{card.practice}</p>

      <Sheet open={all} onOpenChange={setAll} title={`All ${total} cards`} description="One a day for the year. Pick one to try it.">
        <ol className="overflow-y-auto px-4 pb-6">
          {DAILY_CARDS.map((c, i) => (
            <li key={c.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                className="flex min-h-11 w-full gap-3 py-3 text-left"
                aria-current={i + 1 === n || undefined}
                onClick={() => { setN(i + 1); setAll(false) }}
              >
                <span className="w-9 shrink-0 text-label tabular-nums text-fg-2">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-body text-fg-1">{c.quote}</span>
                  {c.by && <span className="block text-label text-fg-2">{c.by}</span>}
                  <span className="mt-1 block text-label text-fg-2">Try: {c.practice}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </Sheet>
    </Card>
  )
}
