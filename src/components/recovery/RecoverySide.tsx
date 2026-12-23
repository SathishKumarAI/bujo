import { ClockCounterClockwise, Lightbulb, ListBullets } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Card } from '../ui'
import { prettyDay } from '../../lib/date'
import type { UrgeWin } from '../../lib/types'
import { TECH_LABEL, techniqueRanking, tiedLabel, topTied } from '../../lib/urge'

/**
 * THE DESKTOP'S RIGHT COLUMN on Recovery (round two brief): what works for
 * you and the last three moments. Progress to the next milestone is
 * `StreakRingCard`, above these.
 *
 * Owns: these two small cards. Does NOT own the streak arithmetic
 * (`lib/streak.ts`) or the full history and its editor (`UrgeHistoryCard`,
 * behind "See all and edit").
 *
 * PRIVACY: someone may glance at this screen, so a recent row names no item,
 * only when and how it went.
 */

/**
 * WHAT WORKS FOR YOU · the most helpful fact on the page, as one sentence.
 * The technique logged most often on the urges you held.
 */
export function WhatWorksCard({ log }: { log: UrgeWin[] }) {
  // Held urges only: "what works" is what was there when it worked.
  const held = log.filter((u) => u.outcome !== 'followed')
  const ranked = techniqueRanking(held)
  const noted = ranked.reduce((n, r) => n + r.count, 0)
  // A tie is not a winner (the HALT trap in CLAUDE.md): `topTied` names both.
  const top = topTied(ranked)
  const names = tiedLabel(top.map((r) => TECH_LABEL[r.technique]))
  return (
    <Card icon={Lightbulb} hideInfo title="What works for you">
      <p className="text-body text-fg-1">
        {top.length === 0
          ? 'Note what helped when you log a moment, and this will say what works for you.'
          : top.length > 1
            ? `${names} have helped equally often, ${top[0].count} times each.`
            : `${names} has helped most often: ${top[0].count} of the ${noted} urges you held with a note of what helped.`}
      </p>
    </Card>
  )
}

/** The last three moments, newest first, with no item names. */
export function RecentCard({ log, onSeeAll }: { log: UrgeWin[]; onSeeAll: () => void }) {
  const rows = [...log].sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date)).slice(0, 3)
  return (
    <Card icon={ClockCounterClockwise} hideInfo title="Recent">
      {rows.length === 0 ? (
        <p className="text-body text-fg-2">Moments you log show here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 py-3">
              <span className="text-body text-fg-1">
                {prettyDay(u.date)}
                {u.at && <span className="text-fg-2">, {new Date(u.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>}
              </span>
              <span className="rounded-pill bg-sec-soft px-3 py-1 text-body text-sec-text">{u.outcome === 'followed' ? 'Hard' : 'Held'}</span>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onSeeAll}
        className="mt-2 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-sec-text underline-offset-4 hover:underline"
      >
        <Icon as={ListBullets} size="md" /> See all and edit
      </button>
    </Card>
  )
}
