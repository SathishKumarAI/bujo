import { MagnifyingGlass, Minus, Sparkle, TrendDown, TrendUp, Trophy, Warning } from '@/components/icons'
import { Icon as AppIcon } from '@/components/Icon'
import { useState } from 'react'
import { useJournal } from '../store'
import { TrackerVisuals } from '../components/trackers/TrackerVisuals'
import { Card, Empty, Input, Segmented } from '../components/ui'
import { Button } from '../components/ui/button'
import { cat, onRaised } from '../lib/colors'
import { plain } from '../lib/plain'
import { FlatCards } from '../components/ui/flatCards'
import { search } from '../lib/stats'
import { insights, weeklyDigest, digestRangeLabel, momentumIndicator } from '../lib/correlations'
import { coachDigest } from '../lib/coach'
import { PageLayout, SectionRail } from '../components/page'
import { useNav } from '../components/shell/nav'
import { useCursor } from '../components/shell/cursor'
import { prettyDay, todayISO} from '../lib/date'
import { WeeklyReview } from '../components/WeeklyReview'
import { useStatsCards } from '../components/insights/StatsPanels'
import { CorrelationMatrixCard, HabitConsistencyCard, JournalVolumeCard, TaskTrendCard } from '../components/insights/NewCharts'
import { LapseLagCard, MoodBandRiskCard, MoodReasonsCard, MoodSwingCard } from '../components/insights/MoodPatterns'
import { CARDS, DOMAINS, DOMAIN_BLURB, DOMAIN_LABEL, SORTS, forDevice, sortResults, visibleCards, type Domain, type Sort } from '../lib/insightsFilter'
import { useDevice } from '../components/shell/device'

/**
 * INSIGHTS · one page, everything on it, and a row of controls that decides
 * what you are looking at.
 *
 * It used to be two tabs. **Insights** held six headings, fifty lines of text
 * and — on the page named Insights — **zero charts**. **Stats** held every plot
 * in the app behind seven `<Section defaultOpen={false}>` folds, so arriving
 * there showed you seven closed titles. Between them the app had roughly
 * twenty analytics surfaces and no way to see any of them without knowing
 * where to click.
 *
 * The folds are gone as a navigation device. The filter row in zone 2 is the
 * single mechanism now: six domain chips, a search that matches a card's
 * *measure* as well as its title, and a sort for the journal results. A fold
 * inside a filtered page is a second answer to "is this on screen", and the
 * closed one was the answer that lost.
 *
 * Zone 2 is still what you *do* here — run the weekly review, search, and
 * choose the view. Everything in zone 3 is a record being read back. On a
 * desktop zone 2 is one toolbar row since 2026-12-12 (owner: read this page
 * in the utility style): the search and the review trigger, 39px where two
 * headed cards had spent 110. The Momentum tiles lead the Overview across
 * the whole pane (`CardMeta.wide`). A phone keeps its two cards.
 *
 * **Merging the two pages reverses BUJO-281**, which split "what changed"
 * (Insights) from "the record" (Stats) — a real distinction, and the split was
 * a reasonable answer to it. It is not the answer that survived contact: a
 * second tab is only cheaper than a fold if people find it, and the charts on
 * the far side of this one had to be excavated. The distinction lives on as
 * `overview` versus the rest, which is a filter chip rather than a journey.
 */
export function Insights() {
  const { data } = useJournal()
  const nav = useNav()
  const { setDay } = useCursor()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [sort, setSort] = useState<Sort>('newest')
  /* One domain at a time, `null` for All — the rail is single-select.
     It was a multi-select chip row whose empty state meant "all", which is
     the right shape for chips and the wrong one for navigation: a rail you
     can put into a state that shows everything AND a state that shows
     nothing has two meanings for one control. */
  const [active, setActive] = useState<Domain | null>(DOMAINS[0])

  const allResults = search(data, q)
  const kinds = ['all', ...new Set(allResults.map((r) => r.kind))]
  const matching = kind === 'all' ? allResults : allResults.filter((r) => r.kind === kind)
  const results = sortResults(matching, sort)
  const found = insights(data)
  const digest = weeklyDigest(data)
  const coach = coachDigest(data)
  const momentum = momentumIndicator(data)

  /* A query crosses domains. Searching for "sleep debt" while the rail sits
     on Records must not return nothing — the search is how you find a card
     whose domain you do not remember, which is the whole reason it exists. */
  const searching = q.trim().length > 0
  const visible = visibleCards(searching || !active ? new Set<Domain>() : new Set([active]), q)
  const show = (id: string) => visible.has(id)
  const filtering = searching

  /** Cards a domain would show under the current query — the rail's counts. */
  function countOf(d: Domain) {
    return CARDS.filter((c) => c.domain === d && visibleCards(new Set([d]), q).has(c.id) && all[c.id]).length
  }

  /**
   * Every card on this page, by the id the registry knows it under.
   *
   * Half of them come from `useStatsCards` (one hook, one shared closure —
   * the month cursor, the heatmap range, the enlarge modal) and half are
   * built here. A card whose data cannot support it yields `null` rather than
   * an empty box; the renderer below skips those, so an absent card never
   * leaves a heading over nothing.
   */
  const stats = useStatsCards()
  const phone = useDevice() === 'mobile'
  // Phone copy in words (COD-590); the desktop keeps its separators.
  const say = phone ? plain : (t: string) => t
  const built: Record<string, React.ReactNode> = {
    ...stats.cards,
    digest: (<Card band title="Weekly digest" subtitle={digestRangeLabel(digest.from, digest.to)}>
  <ul className="space-y-1.5 text-body">
    {/* Avg mood is Momentum's Mood tile, with its own direction, one card
        down. The digest keeps it only when Momentum has too few days to
        draw one. */}
    {digest.lines.filter((l) => l.label !== 'Avg mood' || momentum.length === 0).map((l) => (
      <li key={l.label} className="flex items-center justify-between gap-2">
        <span className="text-fg-2">{l.label}</span>
        <strong className="text-fg-1">{phone ? plain(l.value.replace(/ → from /, ' steady from ')) : l.value}</strong>
      </li>
    ))}
  </ul>
  {(digest.win || digest.slip) && (
    <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-body">
      {digest.win && (
        <p className="flex items-center gap-2">
          <AppIcon as={Trophy} size="sm" style={{ color: onRaised('green') }} />
          <span className="text-fg-1">{say(digest.win)}</span>
        </p>
      )}
      {digest.slip && (
        <p className="flex items-center gap-2">
          <AppIcon as={Warning} size="sm" style={{ color: onRaised('peach') }} />
          <span className="text-fg-1">{say(digest.slip)}</span>
        </p>
      )}
    </div>
  )}
</Card>),
    coach: (<Card band title="Coach digest" subtitle="What to focus on next">
  <p className="mb-3 flex items-center gap-2 text-body font-medium text-fg-1">
    <AppIcon as={Sparkle} size="sm" style={{ color: onRaised('mauve') }} />
    {coach.headline}
  </p>
  {coach.tips.length > 0 && (
    <ul className="space-y-2 text-body">
      {coach.tips.map((t) => (
        <li key={t.id}>
          <button
            onClick={() => nav(t.to as Parameters<typeof nav>[0])}
            className="w-full rounded-control bg-ink-2 px-3 py-2 text-left hover:border-mauve"
          >
            <span className="font-medium text-fg-1">{t.title}</span>
            <span className="block text-label text-fg-2">{say(t.detail)}</span>
          </button>
        </li>
      ))}
    </ul>
  )}
  {/* The coach's correlation is one of Patterns' rows, word for word; it
      stays only when there is no Patterns card to carry it. */}
  {coach.insight && found.length === 0 && (
    <p className="mt-3 border-t border-line pt-3 text-body text-fg-1">
      <span className="mr-1.5 rounded px-1.5 py-0.5 text-label" style={{ background: cat('surface0'), color: coach.insight.strength === 'strong' ? cat('mauve') : cat('subtext0') }}>
        r={coach.insight.r}
      </span>
      {coach.insight.text}
    </p>
  )}
</Card>),
    patterns: found.length > 0 ? (<Card band title="Patterns" subtitle="What your data is telling you">
  <ul className="space-y-2">
    {found.map((ins, i) => (
      <li key={i} className="flex items-center gap-2 text-body">
        <span className="rounded px-1.5 py-0.5 text-label" style={{ background: cat('surface0'), color: ins.strength === 'strong' ? cat('mauve') : cat('subtext0') }}>
          {say(`r=${ins.r} · ${ins.strength}`)}
        </span>
        <span className="text-fg-1">{ins.text}</span>
      </li>
    ))}
  </ul>
</Card>) : null,
    matrix: <CorrelationMatrixCard />,
    /* Always rendered, never `null`.
       Momentum used to vanish whenever no metric qualified, and raising the
       coverage floor made that the normal state after a quiet week — which
       is the worst possible moment to silently remove the card, because the
       absence is indistinguishable from "nothing happened" and teaches
       nobody that a floor exists. It is also the rule the four panels below
       this one already follow, three lines down. */
    momentum: (<Card band title="Momentum" subtitle="Where each metric is trending vs. the week before">
  {momentum.length === 0 ? (
    <Empty>
      Not enough of this week logged to compare it with last week — a metric needs
      four days on both sides before a direction means anything. Rate a few more
      days and the trend appears here.
    </Empty>
  ) : (
  // As many tiles as there are metrics, each at least 11rem: three metrics
  // in a four-slot grid left a hole at the end of the answer row.
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
    {momentum.map((m) => {
      // Stress is inverted: a drop is good. Everything else: up is good.
      const good = m.key === 'stress' ? m.dir === 'down' : m.dir === 'up'
      const Icon = m.dir === 'up' ? TrendUp : m.dir === 'down' ? TrendDown : Minus
      // `subtext0`, never `overlay0`, on the neutral branch. `onRaised` passes
      // neutrals through untouched on purpose ("ground colours are not
      // accents"), so `overlay0` arrives raw and measured **2.41:1** in mocha,
      // 2.07 in neon — the exact partner mistake CLAUDE.md names. It only
      // renders when a metric goes flat, so a seed that produced no flat metric
      // kept it invisible: a branch the seed never takes cannot fail.
      const color = m.dir === 'flat' ? 'subtext0' : good ? 'green' : 'red'
      return (
        <li key={m.key} className="rounded-card bg-ink-2 p-3">
          <div className="flex items-center justify-between">
            <span className="text-label text-fg-2">{m.label}</span>
            <AppIcon as={Icon} size="sm" style={{ color: onRaised(color) }} />
          </div>
          <p className="mt-1 text-heading font-medium tabular-nums text-fg-1">{m.recent}<span className="text-label text-fg-2">{phone ? ' of 10' : '/10'}</span></p>
          <p className="text-label" style={{ color: onRaised(color) }}>
            {m.dir === 'flat' ? 'steady' : `${m.delta > 0 ? '+' : ''}${m.delta} vs last week`}
          </p>
          {/* ── The coverage, as text ────────────────────────────────────────
              This was a `title` tooltip, which on a phone does not exist at
              all and on a desktop requires hovering a figure you have already
              believed. An arrow beats a tooltip every time.

              It is only drawn when the week is incomplete, so a fully logged
              metric stays clean and a partial one is visibly partial. The
              floor in `momentumIndicator` is what stops this from ever
              reading "2 of 7 days" beside a confident arrow — by the time a
              row renders, it rests on at least four. */}
          {m.recentDays < m.window && (
            <p className="text-micro text-fg-3 tabular-nums">{m.recentDays} of {m.window} days</p>
          )}
        </li>
      )
    })}
  </ul>
  )}
</Card>),
    /* The four mood/recovery panels. Each one renders its own empty state
       rather than yielding `null`, because "not enough logged yet" is the
       answer a reader needs on this subject — a card that vanishes below its
       floor teaches nobody that a floor exists, and the floors here are the
       thing keeping six events from reading as a finding. */
    moodreasons: <MoodReasonsCard />,
    moodswing: <MoodSwingCard />,
    lapselag: <LapseLagCard />,
    moodrisk: <MoodBandRiskCard />,
    entryvolume: <JournalVolumeCard />,
    consistency: <HabitConsistencyCard />,
    taskstrend: <TaskTrendCard />,
    habitgrids: <TrackerVisuals data={data} today={todayISO()} />,
  }
  // On a phone, no charts or heatmaps (COD-483) — filtered HERE, once, so the
  // rail's counts and the drawn cards read the same map and a row never
  // promises a card that is not drawn.
  const all = forDevice(built, phone)

  // The three pieces of the finder, drawn twice: inside a card on a phone,
  // in the toolbar row on a desktop.
  const searchBox = (
    <div className="relative">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-2">
        <AppIcon as={MagnifyingGlass} size="sm" />
      </span>
      <Input
        value={q}
        onChange={(e) => { setQ(e.target.value); setKind('all') }}
        placeholder={phone ? 'Search entries, workouts, or a measure' : "Search entries, workouts, or a measure — “sleep debt”, “streak”, “r”…"}
        aria-label="Search the journal and this page"
        // `.zone-act input` is capped at 380px for forms (`layout.css`); the
        // toolbar search is the one exception there, at 32rem.
        className="toolbar-search pl-8"
      />
    </div>
  )
  const filterLine = (<>
    {/* The domain chips are gone from here. Domain selection is the rail
        beside zone 3 now — it was a filter, and a filter that decides
        which of six subjects you are looking at is navigation. Search
        stays in zone 2, because searching IS an act. */}
    {filtering && (
      <p className="mt-2 text-label text-fg-2">
        Showing <strong className="text-fg-1">{visible.size}</strong> of {CARDS.length} panels
        {q.trim() && <>{phone ? ', ' : ' · '}{allResults.length} journal match{allResults.length === 1 ? '' : 'es'} for “{q}”</>}
      </p>
    )}
  </>)
  const resultsPanel = (<>
    {q && (
      <div className="mt-3 border-t border-line pt-3">
        {allResults.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {kinds.length > 2 && kinds.map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                className={`rounded-pill px-2.5 py-0.5 text-label capitalize transition-colors ${
                  kind === k ? 'bg-brand-wash font-medium text-brand-text' : 'bg-ink-2 text-fg-2 hover:text-fg-1'
                }`}
              >
                {k}{k !== 'all' ? ` (${allResults.filter((r) => r.kind === k).length})` : ''}
              </button>
            ))}
            {/* `search()` returns hits in whatever order it walked the
                store — neither chronological nor grouped — so twenty
                results meant reading twenty dates to place them. */}
            <span className="ml-auto">
              <Segmented
                value={sort}
                onChange={setSort}
                options={SORTS.map((s) => ({ value: s, label: s === 'kind' ? 'By type' : s === 'newest' ? 'Newest' : 'Oldest' }))}
              />
            </span>
          </div>
        )}
        {results.length === 0 ? (
          <Empty>No journal entries match “{q}”. The panel filter above may still have hits.</Empty>
        ) : (
          <ul className="space-y-1 text-body">
            {results.slice(0, 50).map((r, i) => (
              <li key={i}>
                <button
                  onClick={() => { if (r.date) { setDay(r.date); nav('today') } }}
                  disabled={!r.date}
                  className="flex w-full gap-2 rounded px-2 py-1 text-left hover:bg-ink-2 disabled:cursor-default"
                >
                  <span className="w-24 shrink-0 text-fg-2">{r.date ? prettyDay(r.date) : '—'}</span>
                  <span className="w-16 shrink-0 text-label" style={{ color: onRaised('sapphire') }}>{r.kind}</span>
                  <span className="text-fg-1">{r.text}</span>
                </button>
              </li>
            ))}
            {results.length > 50 && (
              <li className="px-2 pt-1 text-label text-fg-2">…and {results.length - 50} more. Narrow the query or pick a type.</li>
            )}
          </ul>
        )}
      </div>
    )}
  </>)

  return (
    /* Cards, not folds, on a phone: no ⓘ, subtitles drawn (COD-590). */
    <FlatCards.Provider value={phone}>
    <PageLayout
      /* The dashboard tier. Twenty-three analytics cards in a masonry whose
         third column needs a 1280px container — at 1180 this page drew two
         columns on a 1440 screen with ~260px unused beside it. */
      tier={1440}
      /* Stacked: zone 3 is a full-width grid of read-backs. There is no narrow
         form here to justify the 62/38 split. */
      stacked
      /* No stat bar. Its streak, tasks and 7-day mood were the Weekly
         digest's first three rows, a card below — and the digest also says
         which way each moved. "Left this month" is Plan's. Measured at 1440:
         the same three numbers twice in the first screen (owner, 2026-11-14:
         "content is duplicated"). */
      zone2={phone ? (
        <div className="grid items-start gap-4">
          <WeeklyReview />
          <Card band title="Find & filter" subtitle="One query over the journal and over this page">
            {searchBox}
            {filterLine}
            {resultsPanel}
          </Card>
        </div>
      ) : (
        /* ONE TOOLBAR ROW, not two headed cards (owner, 2026-12-12: read this
           page in the utility style). Measured at 1440 before: zone 2 was
           110px holding two h2s, two one-line blurbs, a search box and one
           button; the first card began at y=237. The only controls were the
           box and the button, so that is what the row holds: the search
           grows, the review trigger sits at its right with its coverage as a
           caption, and the review's steps open as a card under the row
           (`WeeklyReview compact`, which renders `display: contents` so its
           two parts place themselves in this grid). The filter line and the
           journal results take the full row beneath. Everything that was a
           heading is an `aria-label` now. */
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3">
          {searchBox}
          <WeeklyReview compact />
          <div className="col-span-2 empty:hidden">
            {filterLine}
            {resultsPanel}
          </div>
        </div>
      )}
      zone3={
        <>
          {/* ZONE 3 · the six domains the registry names, in its order, one
              heading each.

              It was nine groups under four mechanisms: a bare `MasonryGrid`
              with no heading at all (eight cards), three loose cards inside
              `StatsPanels`' own grid, six `QuietSection` folds titled from a
              different vocabulary ("This week", "Sleep & mood", "Mood views",
              "Fitness stats", "Tasks", "Habits"), and a seventh
              `CollapsibleSection` in this file **also titled "Habits"**. The
              chip row above offered six domain names that appeared nowhere in
              any of it. Measured: seven screens of masonry with the useful
              charts scattered through it.

              Now the chips and the headings are the same six words, and every
              card is under exactly one of them — enforced by the test in
              `insightsFilter.test.ts`, which asserts the rendered map and the
              registry hold the same ids. That test did not exist; the
              registry's docstring claimed it did. */}
          {/* @container/page — the rail folds to a chip row on its OWN width,
              not the window's. Declared on this wrapper rather than on the
              rail, because an element cannot query itself (that one collapsed
              a desktop grid to one column with nothing failing). */}
          {/* Two divs, and the split is load-bearing. An element cannot query
              itself, so `@container/page` and `@4xl/page:grid-cols-…` on one
              div means the grid never fires — the rail read the container
              (it is a child, so it matched) and went vertical while its
              parent stayed a single column, stacking a full-width list of
              six domains above the pane. The comment warning about this was
              already written two lines down. */}
          <div className="@container/page">
          {/* `grid-cols-[minmax(0,1fr)]` spelled out for the phone. With no
              base template the grid gets ONE implicit `auto` track sized to
              its widest item's min-content — the rail is a seven-chip row, so
              the track came out 426px inside a 390px viewport and the whole
              page scrolled sideways (body scrollWidth 491). The rail's own
              `overflow-x-auto` cannot save it: the track overflows, not the
              item. Same trap `CardGrid` carries a paragraph about. */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 @4xl/page:grid-cols-[11rem_minmax(0,1fr)]">
          <SectionRail
            label="Insight domains"
            // A phone drops Body and Tasks whole (both are charts only), and a
            // row reading "Body 0" is a door to nothing. Desktop keeps its
            // zeros: there they answer a search.
            groups={DOMAINS.filter((d) => !phone || countOf(d) > 0).map((d) => ({ id: d, label: DOMAIN_LABEL[d], count: countOf(d) }))}
            value={active}
            onChange={(d) => { setActive(d as Domain | null); setQ('') }}
            allCount={CARDS.filter((c) => visibleCards(new Set<Domain>(), q).has(c.id) && all[c.id]).length}
            filtering={filtering}
            onClear={() => { setQ(''); setKind('all') }}
          />
          <div className="min-w-0">
          {visible.size === 0 ? (
            <Empty>
              Nothing matches “{q}” on this page. Clear the query, or pick a different domain in the rail.
            </Empty>
          ) : (
            DOMAINS.map((d) => {
              const ids = CARDS.filter((c) => c.domain === d && show(c.id) && all[c.id])
              if (ids.length === 0) return null
              return (
                <section key={d} data-domain={d} className="mb-6 last:mb-0">
                  {/* On a phone with one domain picked, the select above already
                      says "Overview · 4", so this row is for screen readers —
                      and its count no longer wraps onto a line of its own. */}
                  <div className={phone && active ? 'sr-only' : 'mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-1.5'}>
                    <h2 className="text-heading font-medium text-fg-1">{DOMAIN_LABEL[d]}</h2>
                    <p className="text-label text-fg-2">{DOMAIN_BLURB[d]}</p>
                    <span className="num ml-auto text-label text-fg-3">{ids.length}</span>
                  </div>
                  {/* TWO COLUMNS AT THE PANE'S WIDTH. `MasonryGrid` asks for a
                      64rem container before its second column, and beside an
                      11rem rail this pane is 902px at 1440 — so every one of
                      28 cards was drawn 902px wide, one per row (Mood & sleep
                      5.3 screens). 52rem is two ~440px columns here. */}
                  {/* A `wide` card takes the whole pane above the columns: the
                      Momentum tiles are the Overview's answer row (four
                      numbers, which way each moved), and in a 440px column
                      they wrapped to two rows of two under a title. */}
                  {ids.filter((c) => c.wide).map((c) => <div key={c.id} data-card={c.id} className="mb-5">{all[c.id]}</div>)}
                  <div className="@container">
                    <div className="columns-1 gap-5 @min-[52rem]:columns-2 [&>*]:mb-5 [&>*]:break-inside-avoid">
                      {ids.filter((c) => !c.wide).map((c) => <div key={c.id} data-card={c.id}>{all[c.id]}</div>)}
                    </div>
                  </div>
                </section>
              )
            })
          )}
          </div>
          </div>
          </div>
          {stats.modal}
          <p className="text-label text-fg-2">
            Task migration &amp; aging live in{' '}
            <Button variant="ghost" size="sm" onClick={() => nav('plan')} className="h-auto p-0">{phone ? 'Plan' : 'Plan →'}</Button>
          </p>
        </>
      }
    />
    </FlatCards.Provider>
  )
}
