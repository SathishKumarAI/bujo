import { Lightbulb, PencilSimple } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { Card } from '../components/ui'
import { DisclosureRow, SectionRail } from '../components/page'
import { Page } from '../components/shell/Page'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { Button } from '../components/ui/button'
import { useEffect, useState } from 'react'
import { CardGrid, SPAN_2 } from '../components/shell/CardGrid'
import { useNav } from '../components/shell/nav'
import { useStickyState } from '../lib/useStickyState'
import { FocusTimer } from '../components/focus/FocusTimer'
import { LogSession } from '../components/focus/LogSession'
import { SessionHistory } from '../components/focus/SessionHistory'
import { TypingDrill, TypingStats } from '../components/focus/TypingBand'
import { FindingsList, InterruptionCost } from '../components/focus/Findings'
import { FlatCards } from '../components/ui/flatCards'
import { useDevice } from '../components/shell/device'
import { FocusPhone } from '../components/focus/FocusPhone'
import {
  CumulativeLine, DayBars, DeepWorkGrid, DurationBars, InterruptionBars, ShareBars,
  TagQualityBars, WeekBars, WeekdayBars,
} from '../components/focus/FocusCharts'
import { todayISO } from '../lib/date'
import {
  cumulativeHours, dailyCodingMinutes, deepWorkHeatmap, focusByDuration, focusByWeekday,
  focusFindings, formatMinutes, interruptionCost, interruptionsTrend, longestSession,
  minutesByProject, minutesByWeekday, qualityByTag, topTags,
  weeklyCodingMinutes, weeklyVolume,
} from '../lib/focus'
import {
  FOCUS_CARDS, FOCUS_DEFAULT_GROUP, FOCUS_GROUPS, FOCUS_GROUP_BLURB, FOCUS_GROUP_LABEL, type FocusGroup,
} from '../lib/focusCards'

/**
 * FOCUS · start a timer (round two redesign, "Mind: Focus").
 *
 * Owns the page's composition. The header says the week's minutes and holds
 * "Log a past session", which opens the form in place. Then three cards: the
 * work timer (the only timer drawing on a desktop since the side rail's went;
 * completion is `useFocusTimerRunner` in the shell), the three strongest
 * findings, and the all-time figures. Below them, the rail of analytics that
 * the All time card links to: `lib/focusCards.ts` is its registry and
 * `Focus.test.tsx` binds it to what renders.
 *
 * Measured before (main, `?demo=1`): 3.5 desktop screens, a StatBar, a timer
 * in a right act column and the rail. The old three-zone reasoning is in git
 * history (`git log -p src/views/Focus.tsx`).
 */
export function Focus() {
  const { data, addDevSession, updateDevSession, removeDevSession } = useJournal()
  const nav = useNav()
  const today = todayISO()
  const sessions = [...(data.devSessions ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1))

  /* Which zone-3 group is on screen. Sticky, so returning to the page returns to
     the subject you were reading — `allowed` is the registry, so a renamed group
     cannot resurrect from a stale localStorage key. */
  const [group, setGroup] = useStickyState<FocusGroup>('focus.group', FOCUS_DEFAULT_GROUP, FOCUS_GROUPS)
  const phone = useDevice() === 'mobile'
  // "Log a past session" opens the form in place, under the header.
  const [logging, setLogging] = useState(false)
  // …and moves focus to its first field (the brief's "More" rule).
  useEffect(() => {
    if (logging) document.querySelector<HTMLElement>('#focus-log header ~ * :is(input, select, textarea, button)')?.focus()
  }, [logging])

  const weekMin = weeklyCodingMinutes(data, today)
  const longest = longestSession(data)
  const findings = focusFindings(data, today)
  const cost = interruptionCost(data)
  const bands = focusByDuration(data)
  const byProject = minutesByProject(data)
  const tags = topTags(data)
  const tagQuality = qualityByTag(data)
  const cum = cumulativeHours(data)
  const interruptions = interruptionsTrend(data, today, 14)

  /**
   * Zone 3's thirteen cards, by the id `lib/focusCards.ts` knows each under.
   *
   * A record because the rail renders one group and the rest must not be in the
   * DOM, and because `Focus.test.tsx` reads the rendered `data-card` set back
   * against the registry in both directions. A card whose data cannot support it
   * yields `null` and the renderer skips it, so an absent card never leaves a
   * heading over nothing — and the rail counts with the same predicate, so a
   * count cannot promise a card that is not there.
   *
   * Which cards take the full row is the registry's `wide` flag, applied to the
   * `data-card` wrapper below: the wrapper is the grid item, so `SPAN_2` on the
   * `Card` inside it does nothing at all.
   */
  const cards: Record<string, React.ReactNode> = {
    findings: (
      <Card band title="What the log says" subtitle="Read off your own sessions — nothing here is advice" hideInfo>
        <FindingsList findings={findings} />
      </Card>
    ),

    days14: (
      <Card band title="Coding minutes" subtitle="Last 14 days · today is the accent bar" hideInfo>
        <DayBars series={dailyCodingMinutes(data, today, 14)} today={today} />
      </Card>
    ),

    cumulative: cum.length >= 2 ? (
      <Card band title="Cumulative hours" subtitle={`${cum[cum.length - 1].hours}h all-time, over ${cum.length} days`} hideInfo>
        <CumulativeLine cum={cum} />
      </Card>
    ) : null,

    weeks12: (
      <Card band title="Week by week" subtitle="Rolling 7-day totals — the reading a 14-day chart cannot give" hideInfo>
        <WeekBars weeks={weeklyVolume(data, today, 12)} />
      </Card>
    ),

    weekday: (
      <Card band title="By weekday" subtitle="When you put the hours in, and when the work is any good" hideInfo>
        <WeekdayBars byWeekday={minutesByWeekday(data)} focusWd={focusByWeekday(data)} />
      </Card>
    ),

    heatmap: (
      <Card band title="Deep-work days" subtitle="Daily minutes, last 26 weeks" hideInfo>
        <DeepWorkGrid heat={deepWorkHeatmap(data, today, 26)} />
      </Card>
    ),

    /* The two cards that did not exist. The page offered a 15/25/50 Pomodoro and
       said nothing about which of them works for the person pressing it, and it
       plotted how often interruptions happen without ever saying whether they
       mattered. Both readings come out of data the page already held. */
    duration: bands.some((b) => b.count > 0) ? (
      <Card band title="How long is a good block" subtitle="Focus score by session length — your own answer to the timer" hideInfo>
        <DurationBars bands={bands} />
      </Card>
    ) : null,

    interruptions: interruptions.some((d) => d.count > 0) ? (
      <Card band title="Interruptions" subtitle="How often they happen, and what they cost" hideInfo>
        <InterruptionBars trend={interruptions} today={today} />
        <InterruptionCost cost={cost} />
      </Card>
    ) : null,

    projects: byProject.length > 0 ? (
      <Card band title="By project" subtitle="Total deep-work minutes" hideInfo>
        <ShareBars rows={byProject.map((p) => ({ label: p.project, min: p.min }))} />
      </Card>
    ) : null,

    tags: tags.length > 0 ? (
      <Card band title="Languages & tools" subtitle="Where the hours go, against where the depth is" hideInfo>
        <TagQualityBars rows={tagQuality} />
      </Card>
    ) : null,

    typingdrill: (
      <Card band title="Typing practice" subtitle="Speed and accuracy drills" hideInfo>
        <TypingDrill />
      </Card>
    ),

    typingstats: (
      <Card band enlargeable title="Speed & accuracy" subtitle="Best, average, this week, and the 14-day trend" hideInfo>
        <TypingStats />
      </Card>
    ),

    history: (
      <Card
        band
        title="History"
        subtitle={`${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}, editable in place`}
        hideInfo
      >
        <SessionHistory sessions={sessions} onSave={updateDevSession} onDelete={removeDevSession} />
      </Card>
    ),
  }

  /** What the selected group renders, and what the rail counts. Same predicate
   *  for both, so a card that yields nothing can never leave a heading over an
   *  empty grid or a rail row promising a card that is not there. */
  const idsIn = (g: FocusGroup) => FOCUS_CARDS.filter((c) => c.group === g && cards[c.id] && (!phone || c.phone))
  // A phone keeps only the cards you act on — the history you edit and the
  // typing drill — so the rail lists only groups that still hold one, and a
  // sticky desktop group with nothing left falls back to the first.
  // Typing is not a rail row: it sits behind its own disclosure row under
  // the rail (sub-screen review: practice, speed and the outside links made
  // the first view 2,236px). A sticky `typing` group falls back below.
  const groups = FOCUS_GROUPS.filter((g) => g !== 'typing' && idsIn(g).length > 0)
  const at = groups.includes(group) ? group : (groups.find((g) => g === 'log') ?? groups[0] ?? group)
  const shown = idsIn(at)

  /* `@container/page` on the OUTER div and the grid on the inner one: an
     element cannot query itself, so putting both on one div means the
     two-column rail layout never fires. And the phone column is spelled
     out because a grid with no `grid-template-columns` gets a single
     implicit `auto` track sized to its widest item's min-content — a
     chip row makes that wider than the viewport and scrolls the whole
     page sideways. Both traps are in docs/design/PAGE-SHAPE.md and both were
     hit on the first call site of every rail so far. */
  const rail = (
    <div className="@container/page mt-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 @4xl/page:grid-cols-[11rem_minmax(0,1fr)]">
        {/* No "All" row: the six groups do not overlap and there is no
            search on this page to cross them, so All could only offer the
            5.7-screen phone page this replaces. */}
        <SectionRail
          label="Focus sections"
          groups={groups.map((g) => ({ id: g, label: FOCUS_GROUP_LABEL[g], count: idsIn(g).length }))}
          value={at}
          onChange={(id) => setGroup((id as FocusGroup | null) ?? FOCUS_DEFAULT_GROUP)}
        />
        <div className="min-w-0">
          <section data-domain={at}>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
              <h2 className="text-heading font-medium text-fg-1">{FOCUS_GROUP_LABEL[at]}</h2>
              <p className="text-label text-fg-2">{FOCUS_GROUP_BLURB[at]}</p>
              <span className="num ml-auto text-label text-fg-3">{shown.length}</span>
            </div>
            {/* Two columns is the ceiling, and it is a correction rather
                than a preference: `CardGrid` asks the *viewport*, so at
                1600 its `2xl:grid-cols-3` fires inside this 722px split
                column and resolves to three tracks of ~227px. `MasonryGrid`
                is not the alternative — it breaks on its container at
                768px, so at 722 it silently draws one column. */}
            <CardGrid className="2xl:grid-cols-2">
              {shown.map((c) => (
                <div key={c.id} data-card={c.id} className={c.wide ? `min-w-0 ${SPAN_2}` : 'min-w-0'}>
                  {cards[c.id]}
                </div>
              ))}
            </CardGrid>
          </section>
        </div>
      </div>
    </div>
  )

  const typingIds = idsIn('typing')
  const typing = typingIds.length > 0 && (
    <DisclosureRow className="mt-5" label="Typing practice" count="Practice, speed and accuracy, outside links">
      <div data-typing>
        <CardGrid className="2xl:grid-cols-2">
          {typingIds.map((c) => (
            <div key={c.id} data-card={c.id} className={c.wide ? `min-w-0 ${SPAN_2}` : 'min-w-0'}>
              {cards[c.id]}
            </div>
          ))}
        </CardGrid>
      </div>
    </DisclosureRow>
  )

  // A phone logs, a desktop reads: the timer and a one-screen log
  // (`FocusPhone`), with the same rail below holding what a phone keeps.
  if (phone) {
    return (
      /* A phone draws cards that open nothing in place (COD-590). */
      <FlatCards.Provider value>
      <FocusPhone
        sessions={sessions}
        recentProjects={byProject.map((p) => p.project).filter((p) => p !== '(no project)')}
        recentTags={tags.map((t) => t.tag)}
        onLog={addDevSession}
        review={<>{rail}{typing}</>}
      />
      </FlatCards.Provider>
    )
  }

  // Total hours and the longest block: the two all-time figures the brief keeps.
  const allHours = cum.length ? cum[cum.length - 1].hours : 0

  return (
    <Page width="wide">
      <PageHeaderSlot
        status={`${formatMinutes(weekMin)} this week. A finished block logs itself.`}
        action={
          <Button variant="secondary" size="lg" aria-expanded={logging} onClick={() => setLogging((v) => !v)}>
            <Icon as={PencilSimple} size="md" /> Log a past session
          </Button>
        }
      />

      {logging && (
        <div id="focus-log">
        <Card title="Log a past session" right={<button type="button" onClick={() => setLogging(false)} className="min-h-11 px-2 text-label text-sec-text hover:underline">Close</button>} hideInfo>
          <LogSession
            onLog={addDevSession}
            // The same two tables the breakdowns read, so the chips are the
            // projects and tags you actually use. "(no project)" is a bucket.
            recentProjects={byProject.map((p) => p.project).filter((p) => p !== '(no project)')}
            recentTags={topTags(data, 8).map((t) => t.tag)}
            sessions={sessions}
          />
        </Card>
        </div>
      )}

      {/* Timer left and wide, the two figures right. A container query on the
          WRAPPER: an element cannot query itself. */}
      <div className="@container/focus">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @3xl/focus:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Card title="Work timer" hideInfo>
            <FocusTimer />
          </Card>

          <div className="flex min-w-0 flex-col gap-5">
            <Card icon={Lightbulb} title="What works for you" right={<span className="text-label text-fg-2">{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}</span>} hideInfo>
              {/* The three strongest findings, each with its numbers; the
                  whole list is "What the log says" in the section below. */}
              <FindingsList findings={findings.filter((f) => /\d/.test(f.text)).slice(0, 3)} />
            </Card>

            <Card title="All time" hideInfo>
              <dl className="flex flex-wrap gap-x-10 gap-y-3">
                <div>
                  <dd className="num text-display font-bold text-fg-1">{allHours} h</dd>
                  <dt className="text-body text-fg-2">focused</dt>
                </div>
                <div>
                  <dd className="num text-display font-bold text-fg-1">{longest ? formatMinutes(longest.durationMin) : 'None yet'}</dd>
                  <dt className="text-body text-fg-2">longest block</dt>
                </div>
              </dl>
              <a href="#focus-more" className="mt-4 inline-flex min-h-11 items-center text-body font-medium text-sec-text hover:underline">
                Rhythm, projects and typing
              </a>
            </Card>
          </div>
        </div>
      </div>

      <section id="focus-more" aria-labelledby="focus-more-h" className="scroll-mt-[calc(var(--header-h,3.5rem)+1rem)]">
        <h2 id="focus-more-h" className="text-title font-bold text-fg-1">Rhythm, projects and typing</h2>
        {rail}
        {typing}
        {/* Mood and sleep are the other half of every finding here, and they
            live on Insights. */}
        <p className="mt-4 text-label text-fg-2">
          Focus against mood and sleep lives in{' '}
          <button onClick={() => nav('insights')} className="inline-flex min-h-11 items-center text-sec-text underline decoration-line underline-offset-2 hover:decoration-current">
            Insights
          </button>
        </p>
      </section>
    </Page>
  )
}
