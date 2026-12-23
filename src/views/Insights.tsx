import { Minus, TrendDown, TrendUp } from '@/components/icons'
import { Icon as AppIcon } from '@/components/Icon'
import { useState } from 'react'
import { useJournal } from '../store'
import { Card } from '../components/ui'
import { Button } from '../components/ui/button'
import { onRaised } from '../lib/colors'
import { FlatCards } from '../components/ui/flatCards'
import { insights, momentumIndicator, digestRangeLabel } from '../lib/correlations'
import { loggedWeek } from '../lib/stats'
import { DisclosureRow, PageLayout } from '../components/page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { todayISO } from '../lib/date'
import { WeeklyReview } from '../components/WeeklyReview'
import { takeReviewRequest } from '../components/insights/reviewRequest'
import { useStatsCards } from '../components/insights/StatsPanels'
import { CorrelationMatrixCard, JournalVolumeCard } from '../components/insights/NewCharts'
import { habitsCards } from '../components/insights/habitsTab'
import { recordsCards } from '../components/insights/recordsTab'
import { useBodyTasksCards } from '../components/insights/useBodyTasksCards'
import { LapseLagCard, MoodBandRiskCard, MoodReasonsCard, MoodSwingCard } from '../components/insights/MoodPatterns'
import { DoNextCard, FindingsRow, ThisWeekCard } from '../components/insights/Overview'
import { CARDS, DOMAIN_LABEL, GROUPS, forDevice, type CardMeta, type Domain } from '../lib/insightsFilter'
import { useDevice } from '../components/shell/device'

/**
 * INSIGHTS · what your data means, in plain words (round two redesign).
 *
 * Six categories, six header tabs (`shell/sections.ts`): Overview is
 * `?view=insights`, the others `?view=insights-<domain>`, all rendered by this
 * one component through its `tab` prop (`App.tsx`). The tabs replace the
 * domain rail that sat beside the cards, and the page's own search box went
 * with it, because Search or add covers the whole app.
 *
 * Overview leads with the answer: three findings as sentences, then journal
 * entries each week, This week and Do next (`components/insights/Overview.tsx`).
 * The Weekly digest and Coach digest are merged into those two. The full
 * correlation table, Patterns and Momentum are on Mood and sleep, one link
 * away. Momentum is drawn only once four rated days exist on both sides of
 * its comparison; until then Do next says so (brief: "a large empty panel").
 *
 * The header carries where things stand (the week and how much of it is
 * logged) and the one action, Start weekly review. A phone has no colored
 * header, so it draws both inline.
 *
 * `lib/insightsFilter.ts` is still the registry: which cards a tab holds, and
 * which are charts a phone does not draw, and, for Mood and sleep,
 * which disclosure row (`GROUPS`) a card sits under; only the first row opens
 * on arrival, and the a11y gate's `openFolds()` opens the rest.
 * `Insights.test.tsx` asserts the six
 * tabs together render exactly the registry.
 */
export function Insights({ tab = 'overview' }: { tab?: Domain }) {
  const { data } = useJournal()
  const [reviewing, setReviewing] = useState(takeReviewRequest)
  const found = insights(data)
  const momentum = momentumIndicator(data)
  const stats = useStatsCards()
  const bodyTasks = useBodyTasksCards()
  const phone = useDevice() === 'mobile'

  const week = loggedWeek(data, todayISO(), data.settings.weekStart ?? 0)
  const logged = week.filter((d) => d.logged).length
  const status = `${digestRangeLabel(week[0].date, week[6].date)}. ${logged} of 7 days logged${logged < 4 ? ', so treat these as early signs' : ''}.`

  const built: Record<string, React.ReactNode> = {
    ...stats.cards,
    findings: <FindingsRow />,
    thisweek: <ThisWeekCard />,
    donext: <DoNextCard />,
    patterns: found.length > 0 ? (<Card band hideInfo title="Patterns">
  <p className="mb-3 text-label text-fg-2">Each line goes with the other. It does not mean one causes the other.</p>
  <ul className="space-y-2">
    {found.map((ins, i) => (
      <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body">
        <span className="rounded-pill bg-sec-soft px-2 py-1 text-label text-sec-text">
          {ins.strength === 'strong' ? 'Strong' : 'Moderate'}, r {ins.r}
        </span>
        <span className="text-fg-1">{ins.text}</span>
      </li>
    ))}
  </ul>
</Card>) : null,
    matrix: <CorrelationMatrixCard />,
    /* Hidden until it can say something: `momentumIndicator` returns nothing
       below four rated days on both sides, and Do next says so in words. */
    momentum: momentum.length === 0 ? null : (<Card band hideInfo title="Momentum">
  <p className="mb-3 text-label text-fg-2">Where each measure is heading against the week before</p>
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
    {momentum.map((m) => {
      // Stress is inverted: a drop is good. Everything else: up is good.
      const good = m.key === 'stress' ? m.dir === 'down' : m.dir === 'up'
      const Icon = m.dir === 'up' ? TrendUp : m.dir === 'down' ? TrendDown : Minus
      // `subtext0`, never `overlay0`, on the neutral branch (2.41:1 in mocha).
      const color = m.dir === 'flat' ? 'subtext0' : good ? 'green' : 'red'
      return (
        <li key={m.key} className="rounded-card bg-ink-2 p-3">
          <div className="flex items-center justify-between">
            <span className="text-label text-fg-2">{m.label}</span>
            <AppIcon as={Icon} size="sm" style={{ color: onRaised(color) }} />
          </div>
          <p className="mt-1 text-heading font-medium tabular-nums text-fg-1">{m.recent}<span className="text-label text-fg-2"> of 10</span></p>
          <p className="text-label" style={{ color: onRaised(color) }}>
            {m.dir === 'flat' ? 'steady' : `${m.delta > 0 ? '+' : ''}${m.delta} against last week, ${good ? 'better' : 'worse'}`}
          </p>
          {/* The coverage, as text, only when the week is incomplete. */}
          {m.recentDays < m.window && (
            <p className="text-label text-fg-2 tabular-nums">{m.recentDays} of {m.window} days</p>
          )}
        </li>
      )
    })}
  </ul>
</Card>),
    /* The four mood/recovery panels render their own empty states: "not
       enough logged yet" is the answer a reader needs on this subject. */
    moodreasons: <MoodReasonsCard />,
    moodswing: <MoodSwingCard />,
    lapselag: <LapseLagCard />,
    moodrisk: <MoodBandRiskCard />,
    entryvolume: <JournalVolumeCard />,
    ...bodyTasks,
    /* Built only on their own tab: each walks a year of days. */
    ...(tab === 'habits' ? habitsCards(data, todayISO()) : {}),
    ...(tab === 'records' ? recordsCards(data, todayISO()) : {}),
  }
  // On a phone, only the key chart per tab (COD-483) — filtered here, once.
  const all = forDevice(built, phone)
  const ids = CARDS.filter((c) => c.domain === tab && all[c.id])
  const card = (id: string) => <div key={id} data-card={id}>{all[id]}</div>
  const groups = GROUPS[tab]
  // The card beside a stack of the rest, as the mockups draw Overview and Records.
  const lead = tab === 'overview' ? 'entryvolume' : tab === 'records' ? 'achievements' : null
  // Which group rows a person opened or shut; unset means the default (first open).
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const panels = (list: CardMeta[]) => (
    <>
      {/* A `wide` card takes the whole pane above the columns. */}
      {list.filter((c) => c.wide).map((c) => <div key={c.id} data-card={c.id} className="mb-5">{all[c.id]}</div>)}
      {/* Two columns from a 52rem pane (two ~440px columns at 1024). */}
      <div className="columns-1 gap-5 @min-[52rem]/page:columns-2 [&>*]:mb-5 [&>*]:break-inside-avoid">
        {list.filter((c) => !c.wide).map((c) => card(c.id))}
      </div>
    </>
  )

  const review = <Button className="min-h-11" onClick={() => setReviewing((o) => !o)} aria-expanded={reviewing}>{reviewing ? 'Close weekly review' : 'Start weekly review'}</Button>

  return (
    /* Cards, not folds, on a phone: no ⓘ, subtitles drawn (COD-590). */
    <FlatCards.Provider value={phone}>
    {/* In the colored header from 48rem up, inline above the cards below. */}
    <PageHeaderSlot status={status} action={review} />
    <PageLayout
      tier={1440}
      stacked
      zone3={reviewing ? <WeeklyReview onClose={() => setReviewing(false)} /> : (
        /* `@container/page` on this wrapper: the grids below query it, and an
           element cannot query itself. */
        <div className="@container/page">
          <section data-domain={tab} aria-label={DOMAIN_LABEL[tab]}>
            {ids.length === 0 ? (
              <Card band hideInfo title={DOMAIN_LABEL[tab]}>
                <p className="text-body text-fg-2">Nothing to read here yet. Log a few days and it fills in.</p>
              </Card>
            ) : lead ? (
              /* Overview and Records, as the mockups draw them: the wide
                 card across the top, the lead card beside a stack of the
                 rest (the weekly chart; Achievements). */
              <div className="grid gap-5">
                {ids.filter((c) => c.wide).map((c) => card(c.id))}
                <div className="grid items-start gap-5 @min-[52rem]/page:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  {all[lead] ? card(lead) : null}
                  <div className="grid gap-5">
                    {ids.filter((c) => !c.wide && c.id !== lead).map((c) => card(c.id))}
                  </div>
                </div>
              </div>
            ) : tab === 'habits' ? (
              /* Habits: At a glance, then cards in pairs that fill the row; an
                 odd last card takes the whole row, so no half is left empty. */
              <div className="grid gap-5">
                {ids.filter((c) => c.wide).map((c) => card(c.id))}
                <div className="grid gap-5 @min-[52rem]/page:grid-cols-2 @min-[52rem]/page:[&>:last-child:nth-child(odd)]:col-span-2">
                  {ids.filter((c) => !c.wide).map((c) => card(c.id))}
                </div>
              </div>
            ) : groups ? (
              /* A long tab is grouped under disclosure rows, the first open
                 (sub-screen review). A row with nothing to draw is left out. */
              <div className="grid gap-5">
                {groups.map((g, i) => {
                  const inGroup = ids.filter((c) => c.group === g)
                  if (inGroup.length === 0) return null
                  return (
                    <DisclosureRow
                      key={g}
                      label={g}
                      count={`${inGroup.length} ${inGroup.length === 1 ? 'panel' : 'panels'}`}
                      open={openGroups[g] ?? i === 0}
                      onOpenChange={(o) => setOpenGroups((s) => ({ ...s, [g]: o }))}
                    >
                      {panels(inGroup)}
                    </DisclosureRow>
                  )
                })}
              </div>
            ) : tab === 'body' || tab === 'tasks' ? (
              /* Training and Tasks (sub-screen review): registry order, a
                 `wide` card on its own row, the cards between them sharing a
                 row that auto-fit closes up, so a hidden card leaves no gap. */
              <div className="grid gap-5">
                {ids.reduce<CardMeta[][]>((rows, c) => {
                  const last = rows[rows.length - 1]
                  if (!c.wide && last && !last[0].wide) last.push(c)
                  else rows.push([c])
                  return rows
                }, []).map((row) => row[0].wide ? card(row[0].id) : (
                  <div key={row[0].id} className="grid items-start gap-5 grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))]">
                    {row.map((c) => card(c.id))}
                  </div>
                ))}
              </div>
            ) : panels(ids)}
          </section>
          {stats.modal}
        </div>
      )}
    />
    </FlatCards.Provider>
  )
}
