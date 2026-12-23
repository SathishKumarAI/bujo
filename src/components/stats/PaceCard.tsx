import { Clock } from '@/components/icons'
import { useJournal } from '../../store'
import { Card } from '../ui'
import { MONTHS } from '../../lib/date'
import { pace, type Span } from '../../lib/pace'

/**
 * Time left · how much of the month and the year is still yours, and whether
 * the days you have spent were logged.
 *
 * The rest of Insights reads the journal backwards: what you did. This one
 * reads it forwards: the only figure on the page you can still change is the
 * number of days that have not happened yet.
 *
 * Sub-screen review (Records): one bar colour for both rows and one plain
 * sentence under each. "10 of 365 days left" beside "90 of the 356 days so far
 * logged" read as a mistake, so the two facts are said apart: "10 days left",
 * then "Logged on 90 of 356 days so far."
 *
 * All arithmetic lives in `lib/pace.ts`; this file only decides what it looks
 * like.
 */
export function PaceCard() {
  const { data } = useJournal()
  const p = pace(data)

  return (
    <Card icon={Clock} band hideInfo title="Time left">
      <div className="space-y-5">
        <SpanRow label={MONTHS[Number(p.month.ym.slice(5)) - 1]} span={p.month} />
        <SpanRow label={String(p.year.year)} span={p.year} />
      </div>
    </Card>
  )
}

/** One period: the share of it already gone as one bar, and the logging in words. */
function SpanRow({ label, span }: { label: string; span: Span }) {
  const spent = Math.min(span.past + 1, span.total) // today is under way
  const logged = span.logged >= spent
    ? `Logged on all ${spent} ${spent === 1 ? 'day' : 'days'} so far.`
    : `Logged on ${span.logged} of ${spent} ${spent === 1 ? 'day' : 'days'} so far.`

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-body">
        <span className="font-medium text-fg-1">{label}</span>
        <span className="text-fg-2"><strong className="num text-fg-1">{span.left}</strong> {span.left === 1 ? 'day left' : 'days left'}</span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-pill bg-ink-2" aria-hidden="true">
        <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${(spent / span.total) * 100}%` }} />
      </div>
      <p className="mt-2 text-label text-fg-2">
        {logged}
        {span.projected != null && span.logged < spent && <> On pace for <span className="num">{span.projected}</span> of {span.total}.</>}
      </p>
    </div>
  )
}
