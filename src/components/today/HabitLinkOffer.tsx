import { Link } from '@/components/icons'
import { Icon } from '../Icon'
import { Button } from '../ui/button'
import { useJournal } from '../../store'
import { todayISO } from '../../lib/date'
import { linkOffers } from '../../lib/habitLink'
import { useStickyState } from '../../lib/useStickyState'

/**
 * The one-time offer to link Exercise, Read and Vitamins to what is logged
 * elsewhere. Never links silently: Yes writes `link` with `linkFrom` = today,
 * then past days are a second, separate choice. The answer is remembered in
 * `bujo.ui.habitLinkOffer` ('no' hides it for good; 'yes' waits for the past
 * days answer; 'done' ends it). The rule is `linkOffers` in `lib/habitLink.ts`.
 */
export function HabitLinkOffer() {
  const { data, updateHabit } = useJournal()
  const [said, setSaid] = useStickyState('habitLinkOffer', 'new', ['new', 'yes', 'no', 'done'])
  const offers = linkOffers(data)

  if (said === 'new' && offers.length > 0) {
    const what = offers.map((o) => o.text).join(', ')
    return (
      <section aria-label="Link habits" className="flex items-center gap-3 rounded-card bg-card py-1 pr-1 pl-4 shadow-raise">
        <Icon as={Link} size="md" className="shrink-0 text-sec-text" />
        <p className="min-w-0 flex-1 text-body text-fg-1">Link {what}? <span className="max-sm:sr-only">Logging one then fills the habit. You can turn it off in the habit&apos;s settings.</span></p>
        <Button size="md" className="shrink-0 px-4" onClick={() => { offers.forEach((o) => updateHabit(o.habit.id, { link: o.link, linkFrom: todayISO() })); setSaid('yes') }}>Yes</Button>
        <Button size="md" variant="ghost" className="shrink-0 px-3" onClick={() => setSaid('no')}>No</Button>
      </section>
    )
  }

  const pending = data.habits.filter((h) => h.link && !h.linkOff && h.linkFrom && h.linkFrom > h.startedOn)
  if (said === 'yes' && pending.length > 0) {
    return (
      <section aria-label="Past days" className="flex items-center gap-3 rounded-card bg-card py-1 pr-1 pl-4 shadow-raise">
        <Icon as={Link} size="md" className="shrink-0 text-sec-text" />
        <p className="min-w-0 flex-1 text-body text-fg-1">Linked from today. Apply to past days too?</p>
        <Button size="md" className="shrink-0 px-4" onClick={() => { pending.forEach((h) => updateHabit(h.id, { linkFrom: undefined })); setSaid('done') }}>Apply to past days</Button>
        <Button size="md" variant="ghost" className="shrink-0 px-3" onClick={() => setSaid('done')}>Keep them</Button>
      </section>
    )
  }
  return null
}
