import { fromISODay, todayISO } from '../../lib/date'
import { ACADEMY_DRILLS } from '../../lib/pickleballAcademy'

/**
 * One drill out of Coaching's library, chosen by the date so it is stable for
 * the day. Pickleball's "Today's drill" and Coaching's "Today's focus" both
 * read this, so the two pages name the same drill.
 */
export function todaysDrill(today = todayISO()) {
  const d = fromISODay(today)
  return ACADEMY_DRILLS[(d.getDate() + d.getMonth() * 3) % ACADEMY_DRILLS.length]
}
