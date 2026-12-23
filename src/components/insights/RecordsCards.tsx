import { ListBullets } from '@/components/icons'
import { Card } from '../ui'
import { useNav } from '../shell/nav'
import { useCursor } from '../shell/cursor'
import { prettyMonth } from '../../lib/date'

/** Browse by month, for the Records tab; `recordsTab.tsx` decides whether it is drawn. */
export function MonthIndex({ months }: { months: { ym: string; days: number }[] }) {
  const nav = useNav()
  const { setMonth } = useCursor()
  return (
    <Card icon={ListBullets} band hideInfo title="Browse by month" subtitle="Days logged in each month">
      <ul className="divide-y divide-line">
        {months.map((m) => (
          <li key={m.ym}>
            <button
              type="button"
              onClick={() => { setMonth(m.ym); nav('monthly') }}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-1 text-left text-body hover:bg-ink-2"
            >
              <span className="text-fg-1">{prettyMonth(m.ym)}</span>
              <span className="num text-fg-2">{m.days === 0 ? 'Plan only' : `${m.days} ${m.days === 1 ? 'day' : 'days'}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
