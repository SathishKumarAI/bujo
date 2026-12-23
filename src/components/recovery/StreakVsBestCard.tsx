import { useContext } from 'react'
import { FlatCards } from '../ui/flatCards'
import { ArrowCounterClockwise, Shield, Target, Trophy, Warning } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card } from '../ui'
import { cat, onRaised } from '../../lib/colors'
import { prettyDay } from '../../lib/date'
import type { streakVsBest, comebackStatus, paceToRecord } from '../../lib/urge'

type VsBest = ReturnType<typeof streakVsBest>
type Comeback = ReturnType<typeof comebackStatus>
type Pace = ReturnType<typeof paceToRecord>

/**
 * Current-run-vs-personal-best ghost bar, plus comeback, pace-to-record and
 * record-approach escalation callouts. Pure presentation; all values derived
 * upstream and passed in.
 */
export function StreakVsBestCard({
  vsBest,
  comeback,
  pace,
  approachCopy,
}: {
  vsBest: VsBest
  comeback: Comeback
  pace: Pace
  approachCopy: { color: string; text: string } | null
}) {
  const flat = useContext(FlatCards)
  return (
    <Card icon={Shield} band hideInfo title="Current vs your best" subtitle={vsBest.isRecord ? 'You’re writing a new record right now' : `${vsBest.daysToBeat} day${vsBest.daysToBeat === 1 ? '' : 's'} to match your best`}>
      <div className="relative h-4 overflow-hidden rounded-pill" style={{ background: cat('surface0') }}>
        {/* ghost = personal best (full width reference) */}
        <div className="absolute inset-0 rounded-pill" style={{ background: cat('peach') + '2e' }} />
        {/* solid = current run, proportional to best */}
        <div className="relative h-full rounded-pill transition-[width] duration-500"
          style={{ width: `${vsBest.pct}%`, background: vsBest.isRecord ? cat('green') : cat('mauve') }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-label">
        <span style={{ color: vsBest.isRecord ? cat('green') : cat('mauve') }}><span className="font-medium">{vsBest.current}</span>d now</span>
        <span className="text-fg-2 inline-flex items-center gap-1"><Icon as={Trophy} size="sm" style={{ color: onRaised('peach') }} /> best {vsBest.best}d</span>
      </div>
      {comeback.isComeback && (
        <div className="mt-3 inline-flex w-full items-center gap-2 rounded-card p-2.5 text-body" style={{ background: cat('green') + '14', border: `1px solid ${cat('green')}44` }}>
          <Icon as={ArrowCounterClockwise} size="sm" style={{ color: onRaised('green') }} className="shrink-0" />
          <span className="text-fg-2"><span className="font-medium" style={{ color: onRaised('green') }}>Comeback unlocked.</span> This run beats your last streak ({comeback.prevStreak}d) by <strong style={{ color: onRaised('green') }}>{comeback.by} day{comeback.by === 1 ? '' : 's'}</strong>{flat ? '. The slip didn’t win.' : ' · the slip didn’t win.'}</span>
        </div>
      )}
      {/* Pace-to-record projection (#298) · concrete calendar target */}
      {!pace.alreadyRecord && pace.matchDate && (
        <div className="mt-3 inline-flex w-full items-center gap-2 rounded-card p-2.5 text-label" style={{ background: cat('mauve') + '12', border: `1px solid ${cat('mauve')}33` }}>
          <Icon as={Target} size="sm" style={{ color: onRaised('mauve') }} className="shrink-0" />
          <span className="text-fg-2">Stay clean and you’ll <strong style={{ color: onRaised('mauve') }}>match your best on {prettyDay(pace.matchDate)}</strong>{flat ? ', a new record the very next day (' : ' · a new record the very next day ('}{pace.beatDate && prettyDay(pace.beatDate)}). {pace.daysToMatch} day{pace.daysToMatch === 1 ? '' : 's'} away.</span>
        </div>
      )}
      {/* Record-approach escalation (#321) · the cost of slipping rises near your best */}
      {approachCopy && (
        <div className="mt-3 inline-flex w-full items-center gap-2 rounded-card p-2.5 text-label" style={{ background: cat(approachCopy.color) + '14', border: `1px solid ${cat(approachCopy.color)}44` }}>
          <Icon as={Warning} size="sm" style={{ color: onRaised(approachCopy.color) }} className="shrink-0" />
          <span className="text-fg-2">{approachCopy.text}</span>
        </div>
      )}
    </Card>
  )
}
