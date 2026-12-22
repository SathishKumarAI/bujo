import { useNav } from '../shell/nav'
import { DRILL_FIXES } from '../../lib/pickleballAcademy'
import { todaysDrill } from './todaysDrill'
import { PracticeTick } from '../coaching/PracticeTick'
import { VideoLink } from '../VideoLink'
import { drillQuery } from '../../lib/video'
import { RevealLink, TrainCard } from '../page/TrainCard'

/**
 * TODAY'S DRILL, a card beside Pickleball's log (round two): the drill's
 * name, one sentence, Mark drilled, and a link to watch it or open Coaching.
 *
 * The tick writes `settings.practiceLog`, the same key the coaching manual
 * uses, so drilling it here or there is one record. The "fixes" line names
 * the complaint the drill answers, when its skill has one.
 */
export function TodayDrill() {
  const nav = useNav()
  const drill = todaysDrill()
  const fixes = DRILL_FIXES[drill.skill]
  return (
    <TrainCard title="Today’s drill" right={drill.skill}>
      <h3 className="text-title font-bold text-fg-1">{drill.name}</h3>
      <p className="mt-2 text-body text-fg-2">{drill.how}</p>
      {fixes && <p className="mt-1 text-body text-fg-2">Fixes: {fixes}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <PracticeTick kind="drill" name={drill.name} />
        <VideoLink name={drill.name} query={drillQuery(drill.name)} label="Watch form" className="min-h-11" />
        <RevealLink onClick={() => nav('coaching')}>Open coaching</RevealLink>
      </div>
    </TrainCard>
  )
}
