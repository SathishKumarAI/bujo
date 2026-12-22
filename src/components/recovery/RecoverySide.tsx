import { Card } from '../ui'
import { prettyDay } from '../../lib/date'
import type { Milestone } from '../../lib/streak'
import type { UrgeWin } from '../../lib/types'
import { TECH_LABEL, techniqueRanking, tiedLabel, topTied } from '../../lib/urge'

/**
 * THE DESKTOP'S RIGHT COLUMN on Recovery (round two brief): progress to the
 * next milestone, what works for you, and the last three moments.
 *
 * Owns: these three small cards. Does NOT own the streak arithmetic
 * (`lib/streak.ts`) or the full history and its editor (`UrgeHistoryCard`,
 * behind "See all and edit").
 *
 * PRIVACY: someone may glance at this screen, so a recent row names no item,
 * only when and how it went.
 */

/** One bar, from zero to the milestone the header names (`progressPct`). */
export function ProgressCard({ pct, next }: { pct: number; next?: Milestone }) {
  return (
    <Card hideInfo title="Progress">
      <div
        className="h-3 overflow-hidden rounded-pill bg-ink-2"
        role="progressbar"
        aria-label={next ? `Progress to ${next.label}` : 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full rounded-pill bg-sec-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-body text-fg-2">
        <span>Start</span>
        <span>{next ? next.label : 'Every milestone reached'}</span>
      </div>
    </Card>
  )
}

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
    <Card hideInfo title="What works for you">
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
    <Card hideInfo title="Recent">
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
        className="mt-2 inline-flex min-h-11 items-center text-body font-semibold text-sec-text underline-offset-4 hover:underline"
      >
        See all and edit
      </button>
    </Card>
  )
}
