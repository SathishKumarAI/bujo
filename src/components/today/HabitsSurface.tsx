/**
 * TRACKERS · the habit page.
 *
 * Owns the three zones, the layout switcher and which layout is showing, the
 * month/week/day range, the tracker settings popover, "add a habit", and the
 * two overlay slots.
 *
 * Owns nothing that draws a habit. Every layout is a component — five of them,
 * and the switcher picks one: `CategoryRows` (the month grid),
 * `GridCardsLayout`, `ActivityLayout`, `RoutineTimeline` and `RadialTracker`.
 * `components/trackers/README.md` has the change → file table.
 *
 * It was 1,048 lines until those moved out, twice the ceiling in the root
 * `CLAUDE.md`. If you move any of it again, move it by line range and diff the
 * rendered markup — `views/Pullups.tsx` retyped a data module inline and lost
 * eleven workout formats with every gate green.
 */
import { CheckCircle, Clock, FadersHorizontal, GridFour, PersonSimpleRun, Plus, RadioButton, SquaresFour } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Suspense, lazy, useState } from 'react'
import { useJournal } from '../../store'
import { dayHabitSummary } from '../../lib/streak'
import { addDays, monthDays, prettyDay, prettyMonth, todayISO, weekColumn } from '../../lib/date'
import { Card, Empty, Segmented } from '../ui'
import { Button } from '../ui/button'
import { useCursor } from '../shell/Page'
import { useNav } from '../shell/nav'
import { PageLayout, StatBar } from '../page'
import { SmartInput } from '../SmartInput'
import { cat, HABIT_COLORS, onAccent, onRaised } from '../../lib/colors'
import { habitStreak } from '../../lib/stats'
import { trackerSummary } from '../../lib/habitStats'
import { rollingAverage } from '../../lib/correlations'
import { RadialTracker } from '../RadialTracker'
import { HABIT_CATEGORIES as CATEGORIES, type HabitCategory, type HabitType } from '../../lib/types'
import { ActivityLayout } from '../ActivityLayout'
import { GridCardsLayout } from '../GridCardsLayout'
import { HabitDetail } from '../trackers/HabitDetail'
import { HabitEditor } from '../trackers/HabitEditor'
import { HabitRows } from '../trackers/HabitRows'
import { RoutineTimeline } from '../trackers/RoutineTimeline'
import { CategoryRows } from '../trackers/CategoryRows'
// Code-split: these two are the only recharts users on the eager path, and
// through them the whole 446 KB recharts chunk was preloaded on every load of
// every page (`index.html` `modulepreload`). Today is the landing view, so
// its imports ARE the initial bundle. The fallback holds the cards' height so
// zone 3 does not jump when the chunk lands.
const MetricsTrendCard = lazy(() => import('../trackers/MetricsTrendCard').then((m) => ({ default: m.MetricsTrendCard })))
const CategoryConsistencyCard = lazy(() => import('../trackers/CategoryConsistencyCard').then((m) => ({ default: m.CategoryConsistencyCard })))
import { QuietSection as CollapsibleSection } from '../CollapsibleSection'
import { useConfirm } from '../ConfirmDialog'
import { useStickyState } from '../../lib/useStickyState'
import { useJustCaptured } from '../CaptureReceipt'
import { useDevice } from '../shell/device'
import { Cell, Cells } from '../ui/cells'
import { Sheet } from '../ui/sheet'
import { METRIC_KEY } from '../../lib/recordKeys'
import { notify } from '../../lib/notify'

/** The three metrics this page plots — the only ones it can point at. */
const TREND_FIELDS = ['mood', 'stress', 'sleep'] as const

const TRACKER_VIEW_MODES = ['day', 'week', 'month'] as const

/** One-click habit presets (sensible defaults). */
const HABIT_PRESETS: { name: string; emoji: string; category: HabitCategory; color: string; type?: HabitType; target?: number; unit?: string; weeklyGoal?: number; avoid?: boolean }[] = [
  { name: 'Water', emoji: '💧', category: 'food', color: 'sky', type: 'count', target: 8, unit: 'glasses', weeklyGoal: 7 },
  { name: 'Exercise', emoji: '🏃', category: 'movement', color: 'green', weeklyGoal: 4 },
  { name: 'Read', emoji: '📚', category: 'wellness', color: 'peach', weeklyGoal: 7 },
  { name: 'Meditate', emoji: '🧘', category: 'wellness', color: 'lavender', weeklyGoal: 7 },
  { name: 'Sleep 8h', emoji: '😴', category: 'wellness', color: 'blue', weeklyGoal: 7 },
  // ── new types: timer (minutes) + rating (1–5) ──
  { name: 'Run', emoji: '🏃', category: 'movement', color: 'green', type: 'timer', target: 30, unit: 'min' },
  { name: 'Stretch', emoji: '🤸', category: 'movement', color: 'teal', type: 'timer', target: 10, unit: 'min' },
  { name: 'Focus', emoji: '🎯', category: 'wellness', color: 'mauve', type: 'timer', target: 90, unit: 'min' },
  { name: 'Typing practice', emoji: '⌨️', category: 'wellness', color: 'sapphire', type: 'timer', target: 60, unit: 'min' },
  { name: 'Mood', emoji: '😊', category: 'wellness', color: 'yellow', type: 'rating' },
  { name: 'Energy', emoji: '⚡', category: 'wellness', color: 'peach', type: 'rating' },
  { name: 'Steps', emoji: '👟', category: 'movement', color: 'sapphire', type: 'count', target: 10000, unit: 'steps' },
  // Was `count`, target 2 — which told the app that two cups was a goal to
  // REACH, so a 2-cup day scored as a win and a 4-cup day scored as a win with
  // room to spare. It is a ceiling, and now says so.
  { name: 'Coffee', emoji: '☕', category: 'stimulant', color: 'rosewater', type: 'limit', target: 2, unit: 'cups' },
  { name: 'Vitamins', emoji: '💊', category: 'food', color: 'flamingo' },
  { name: 'Journal', emoji: '✍️', category: 'wellness', color: 'lavender' },
  // ── habits to avoid / quit (logging a day = a slip) ──
  { name: 'No sugar', emoji: '🍬', category: 'food', color: 'red', avoid: true },
  { name: 'Alcohol-free', emoji: '🍺', category: 'stimulant', color: 'red', avoid: true },
  { name: 'Smoke-free', emoji: '🚬', category: 'stimulant', color: 'red', avoid: true },
  { name: 'No doomscroll', emoji: '📱', category: 'wellness', color: 'red', avoid: true },
]

/**
 * HABITS · Today's fourth surface, and the whole of what was the Trackers page.
 *
 * It was `views/Trackers.tsx`, a `Body → Tracking` tab. Moved here because the
 * habit grid is part of the day, not a separate destination — the daily tick
 * already lived on Today (`TodayHabits`, `TodayCountHabits`) while the month
 * view of the same data sat two sections away.
 *
 * **The markup is not retyped.** The file was `git mv`d and only its wrapper,
 * its imports and its export shape changed, so a rendered-output diff can
 * prove the move lost nothing. That check is not optional here: this repo has
 * already lost eleven workout formats to a pass that retyped a module instead
 * of moving it, with every gate green.
 *
 * It owns its own `PageLayout`, **stacked**, for the same reason the Trackers
 * page was stacked: the month grid is 31 columns needing ~910px, and Today's
 * 62/38 split would give it a horizontal scrollbar that hides the last week of
 * the month — the surface's whole subject.
 *
 * A component rather than the hook this first was: a file whose only export is
 * a hook breaks fast refresh (`react-refresh/only-export-components`), and
 * handing three zones back to a caller that immediately passes them to
 * `PageLayout` was indirection with no reader.
 */
export function HabitsSurface({ slot }: { slot: 'capture' | 'review' }) {
  const { data, toggleHabit, setHabitValue, addHabit, setSettings, updateHabit } = useJournal()
  const phone = useDevice() === 'mobile'
  const [adding, setAdding] = useState(false)

  /** Drag-reorder within a category: rewrite `order` to the new sequence. */
  function reorderHabits(category: HabitCategory, dragId: string, dropId: string) {
    if (dragId === dropId) return
    const list = data.habits.filter((h) => h.category === category).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const from = list.findIndex((h) => h.id === dragId)
    const to = list.findIndex((h) => h.id === dropId)
    if (from < 0 || to < 0) return
    const [moved] = list.splice(from, 1)
    list.splice(to, 0, moved)
    list.forEach((h, i) => { if ((h.order ?? 0) !== i) updateHabit(h.id, { order: i }) })
  }
  // `day` is the page's date cursor — the day every other Today card writes
  // to. The tick list used to read `todayISO()` instead, so stepping the top
  // bar to yesterday moved mood and notes to yesterday and left a habit tap
  // landing on today. The month grid below keeps its own month (`ym`).
  const { month: ym, day, setDay } = useCursor()
  const navigate = useNav()
  const [newHabit, setNewHabit] = useState('')
  const [cat0, setCat0] = useState<HabitCategory>('custom')
  // Polarity for the habit about to be added. The PRESETS below have carried
  // `avoid` all along (“Alcohol-free”, “No doomscroll”); the free-text path had
  // no way to say it, so anything you typed yourself — “Vaping”, “Energy
  // drinks” — arrived as a BUILD habit and started counting a streak of doing
  // it. Default `false`, because most habits are things to build and a
  // defaulted-wrong polarity is what this whole change is about.
  const [avoid0, setAvoid0] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  // Tapping a habit opens its read-first activity detail (heatmap + stats);
  // "Edit" inside hands off to the settings editor.
  const [viewing, setViewing] = useState<string | null>(null)
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set())
  const [showSettings, setShowSettings] = useState(false)
  const [radial, setRadial] = useState(typeof window !== 'undefined' && window.location.search.includes('wheel'))
  // Sticky: day / week / month is a habit of reading, not a per-visit choice.
  const [viewMode, setViewMode] = useStickyState<'day' | 'week' | 'month'>('trackers.viewMode', 'month', TRACKER_VIEW_MODES)
  const layout = data.settings.trackerLayout ?? 'classic'
  const today = todayISO()

  const s = data.settings
  const compact = s.trackerDensity === 'compact'
  const cell = compact ? 'h-3 w-3' : 'h-4 w-4'
  const weekStart = s.weekStart ?? 0
  let days = monthDays(ym)
  if (s.trackerHideWeekends) days = days.filter((d) => { const c = weekColumn(d, weekStart); return weekStart === 1 ? c < 5 : c > 0 && c < 6 })
  // Day/Week/Month focus: narrow the visible columns.
  if (viewMode === 'day') {
    days = [today]
  } else if (viewMode === 'week') {
    const col = weekColumn(today, weekStart)
    const start = addDays(today, -col)
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
    if (s.trackerHideWeekends) days = days.filter((d) => { const c = weekColumn(d, weekStart); return weekStart === 1 ? c < 5 : c > 0 && c < 6 })
  }

  const visibleHabits = data.habits.filter((h) => s.trackerShowArchived || !h.archived)

  // Chart with rolling averages.
  const allDays = monthDays(ym)
  const moodAvg = rollingAverage(allDays.map((d) => data.metrics.find((x) => x.date === d)?.mood))
  const stressAvg = rollingAverage(allDays.map((d) => data.metrics.find((x) => x.date === d)?.stress))
  const sleepAvg = rollingAverage(allDays.map((d) => data.metrics.find((x) => x.date === d)?.sleep))
  const chartData = allDays.map((d, i) => {
    const m = data.metrics.find((x) => x.date === d)
    return { day: Number(d.slice(8)), mood: m?.mood, stress: m?.stress, sleep: m?.sleep, moodAvg: moodAvg[i], stressAvg: stressAvg[i], sleepAvg: sleepAvg[i] }
  })

  /** True when a habit by this name already exists (case-insensitive) · used to
   *  prevent duplicate trackers from manual add or preset taps. */
  const habitExists = (name: string) => data.habits.some((h) => h.name.trim().toLowerCase() === name.trim().toLowerCase())

  function add() {
    const name = newHabit.trim()
    if (!name) return
    if (habitExists(name)) { notify.info(`You already track “${name}”`, 'Find it in the grid below.'); setNewHabit(''); return }
    addHabit({ name, category: cat0, color: HABIT_COLORS[data.habits.length % HABIT_COLORS.length], ...(avoid0 ? { avoid: true } : {}) })
    setNewHabit('')
    setAvoid0(false)
  }

  // Which day in view a capture just wrote a wellbeing metric to, and WHICH of
  // the three lines it wrote. Read off the days actually plotted rather than
  // assuming "today": the capture carries the date cursor, and the page can be
  // looking at a different month.
  const justCaptured = useJustCaptured()
  const justMetric = allDays
    .map((d) => ({ day: Number(d.slice(8)), fields: TREND_FIELDS.filter((f) => justCaptured.has(METRIC_KEY(d, f))) }))
    .find((x) => x.fields.length > 0)

  const sum = trackerSummary(data, (id, t) => habitStreak(data, id, t), today)
  const hasHabits = visibleHabits.length > 0
  // The comment here used to say "same filter TodayStrip applies, so the header
  // count and the chips agree". That was true of each other and false of
  // `trackerSummary` one line above, which is rendered as "today done N%" in
  // the stat bar directly over this card — it uses `isScheduledOn` and build
  // habits, this used a weekday-only test over every habit. Two numbers about
  // today, 60px apart, from two definitions.
  //
  // Both now come from `habitsDueOn`. `buildOnly` is the second half of the
  // correction and the sharper one: `habitDoneOn` is true for an *avoid* habit
  // when you LOGGED it, which means you slipped — so slipping on "no doomscroll"
  // used to push the "done" count UP. A ratio that rewards failure.
  //
  // Both halves now live in `dayHabitSummary`, because Today's masthead prints
  // the same ratio and a third independent count was exactly how the first two
  // came to disagree.
  const { due: dueToday, done: todayDone } = dayHabitSummary(data, day, { includeArchived: s.trackerShowArchived })

  return (
    <>
    {/* ONE COMPONENT, TWO SLOTS.

        Today places the capture card in its act column and this review block
        full-width below it, so the habit grid keeps the ~910px it needs while
        the thing you tap sits with the rest of the day's input. Two instances
        render disjoint halves; neither draws the other's chrome. */}
    <PageLayout
      tier={1180}
      stacked
      zone1={slot === 'review' ? (hasHabits ? (
        <StatBar
          facts={[
            { label: 'today done', value: `${sum.todayPct}%` },
            { label: sum.topStreakHabit ?? 'top streak', value: `${sum.topStreak}d` },
            { label: 'avg consistency', value: `${sum.avgConsistency}%` },
          ]}
        />
      ) : undefined) : undefined}
      zone2={slot === 'capture' ? (

        // `contents`: an anchor for Today's "streak at risk" / "habits left"
        // taps (COD-500) with no box of its own, so the layout is untouched.
        <div id="today-habits" className="contents">
        <Card
          icon={CheckCircle}
          hideInfo
          title="Habits"
          right={dueToday ? <span className="text-body tabular-nums text-fg-2">{todayDone} of {dueToday} done</span> : undefined}
        >
          {/* No progress rule under the title: the header's habit ring
              (`views/today/TodayHeader`) and the count beside the title
              already say it (redesign brief, Today). */}
          {/* Six tiles on a phone, so the Habits tab is one screen at 390x844. */}
          <HabitRows habits={visibleHabits} data={data} today={day} onToggle={toggleHabit} onSetValue={setHabitValue} first={phone ? 6 : undefined} />
          {/* On a phone a row that opens a sheet, not a fold in the card
              (owner, 2026-11-13: nothing that opens in place). COD-594. */}
          {phone ? (
            <>
              <Cells>
                <Cell icon={Plus} tone="sec" title="Add a habit" subtitle="Quick add, or make your own" opensSheet onPress={() => setAdding(true)} />
              </Cells>
              <Sheet open={adding} onOpenChange={setAdding} title="Add a habit">
                <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-body text-fg-2">Quick add:</span>
              {HABIT_PRESETS.map((p) => (
                <button
                  key={p.name}
                  disabled={habitExists(p.name)}
                  title={habitExists(p.name) ? 'Already added' : undefined}
                  onClick={() => { if (habitExists(p.name)) return; addHabit({ name: p.name, emoji: p.emoji, category: p.category, color: p.color, type: p.type, target: p.target, unit: p.unit, weeklyGoal: p.weeklyGoal, avoid: p.avoid }) }}
                  className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-3 py-1 text-body text-fg-1 hover:border-sec-text hover:text-fg-1 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-fg-1"
                >
                  {p.emoji} {p.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full max-w-xs">
                <SmartInput
                  value={newHabit}
                  onChange={setNewHabit}
                  onSubmit={() => add()}
                  suggestCtx={{ tags: [], recents: [], habits: data.habits.map((h) => h.name) }}
                  dupItems={data.habits.map((h) => ({ id: h.id, text: h.name }))}
                  onGoToDuplicate={(id) => { setEditing(id); setNewHabit('') }}
                  placeholder="New habit / food / stimulant…"
                  className="h-11"
                />
              </div>
              {/* Named only by its options until COD-93 armed the a11y gate to
                  open folds. It sits inside a DisclosureRow, so axe had never
                  seen it — a screen reader announced "combo box" and nothing. */}
              <select value={cat0} onChange={(e) => setCat0(e.target.value as HabitCategory)} aria-label="Category for the new habit" className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-2 py-2 text-body text-fg-1">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {/* BUILD or CUT DOWN, asked at the moment it is decidable.

                  A `<select>` and not a checkbox: "Habit to avoid" as a tick
                  states one side and leaves the other implied, and the implied
                  side is the one that was silently wrong for everybody. Two
                  named options make the default visible, and the words say what
                  happens rather than naming the flag — nobody adding "Vaping"
                  is looking for a field called "avoid".

                  The editor keeps its checkbox; this is the creation-time
                  question, and `Habit.avoid` is still the one stored field. */}
              <select
                value={avoid0 ? 'cut' : 'build'}
                onChange={(e) => setAvoid0(e.target.value === 'cut')}
                aria-label="Is this a habit to build or to cut down on?"
                className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-2 py-2 text-body text-fg-1"
              >
                <option value="build">do more of</option>
                <option value="cut">cut down on</option>
              </select>
              {/* Second style: the header holds the page's one primary. */}
              <Button size="lg" onClick={add} className="press-3d inline-flex items-center gap-2"><Icon as={Plus} size="sm" /> Add habit</Button>
            </div>
</div>
              </Sheet>
            </>
          ) : (<>
          {/* A link that opens the fields in place (brief, "More" links): it
              was a 27px `DisclosureRow` in 13px grey under the tiles. */}
          <button
            type="button"
            aria-expanded={adding}
            onClick={() => setAdding((a) => !a)}
            className="mt-1 min-h-11 text-body font-semibold text-sec-text hover:underline"
          >
            Add a habit
          </button>
          {adding && <div className="collapse-in space-y-3 pt-2">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-body text-fg-2">Quick add:</span>
              {HABIT_PRESETS.map((p) => (
                <button
                  key={p.name}
                  disabled={habitExists(p.name)}
                  title={habitExists(p.name) ? 'Already added' : undefined}
                  onClick={() => { if (habitExists(p.name)) return; addHabit({ name: p.name, emoji: p.emoji, category: p.category, color: p.color, type: p.type, target: p.target, unit: p.unit, weeklyGoal: p.weeklyGoal, avoid: p.avoid }) }}
                  className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-3 py-1 text-body text-fg-1 hover:border-sec-text hover:text-fg-1 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-fg-1"
                >
                  {p.emoji} {p.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full max-w-xs">
                <SmartInput
                  value={newHabit}
                  onChange={setNewHabit}
                  onSubmit={() => add()}
                  suggestCtx={{ tags: [], recents: [], habits: data.habits.map((h) => h.name) }}
                  dupItems={data.habits.map((h) => ({ id: h.id, text: h.name }))}
                  onGoToDuplicate={(id) => { setEditing(id); setNewHabit('') }}
                  placeholder="New habit / food / stimulant…"
                  className="h-11"
                />
              </div>
              {/* Named only by its options until COD-93 armed the a11y gate to
                  open folds. It sits inside a DisclosureRow, so axe had never
                  seen it — a screen reader announced "combo box" and nothing. */}
              <select value={cat0} onChange={(e) => setCat0(e.target.value as HabitCategory)} aria-label="Category for the new habit" className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-2 py-2 text-body text-fg-1">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {/* BUILD or CUT DOWN, asked at the moment it is decidable.

                  A `<select>` and not a checkbox: "Habit to avoid" as a tick
                  states one side and leaves the other implied, and the implied
                  side is the one that was silently wrong for everybody. Two
                  named options make the default visible, and the words say what
                  happens rather than naming the flag — nobody adding "Vaping"
                  is looking for a field called "avoid".

                  The editor keeps its checkbox; this is the creation-time
                  question, and `Habit.avoid` is still the one stored field. */}
              <select
                value={avoid0 ? 'cut' : 'build'}
                onChange={(e) => setAvoid0(e.target.value === 'cut')}
                aria-label="Is this a habit to build or to cut down on?"
                className="min-h-11 rounded-control border border-line-strong bg-ink-0 px-2 py-2 text-body text-fg-1"
              >
                <option value="build">do more of</option>
                <option value="cut">cut down on</option>
              </select>
              {/* Second style: the header holds the page's one primary. */}
              <Button size="lg" onClick={add} className="press-3d inline-flex items-center gap-2"><Icon as={Plus} size="sm" /> Add habit</Button>
            </div>
          </div>}
          </>)}
        </Card>
        </div>
      
      ) : undefined}
      zone3={slot === 'review' ? (<>

      {/* Trends are no longer behind a fold. They were inside a section that
          happened to default open, which is a fold you have not noticed yet —
          and the same accordion pattern that hid Fitness's training calendar,
          the single most useful thing on that page, for months. Zone 3 is where
          recorded things belong, so they are simply here. */}
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Suspense fallback={<div className="min-h-72 lg:col-span-3" aria-busy="true" />}>
          <MetricsTrendCard chartData={chartData} ym={ym} just={justMetric ?? null} />
          <CategoryConsistencyCard categories={CATEGORIES} habits={visibleHabits} data={data} />
        </Suspense>
      </div>

      {/* The one *region* fold. `CollapsibleSection` rather than a second
          `DisclosureRow`: the codebase distinguishes them deliberately — a
          disclosure is a quiet row for optional form fields, a section folds a
          whole titled region with card chrome. */}
      {/* Folded by default, and the fold is remembered. `CollapsibleSection`'s
          `defaultOpen` prop is documented "Deep-analytics groups default to
          collapsed" and then defaults to `true`, so this section — five cards
          and roughly 900px of them — opened on every visit despite being the
          fifth thing on the page. The component default is left alone: it is
          shared, and flipping it would silently close folds across the app.
          `stickyKey` means a reader who wants these open only says so once,
          the same bargain the Day/Week/Month control already makes.

          Note for the next person: `npm run a11y` walks the rendered page, so
          nothing in here is scanned while it is shut. It was re-run with the
          section expanded for this change — keep doing that. */}
      {/* MANAGEMENT, not analytics.
          The five habit charts that were here — completion heatmap, streak
          leaderboard, monthly trend, best weekdays, perfect days — moved to
          Insights, which is the analytics page and already carried overlapping
          versions of three of them. What is left is the pair you come here to
          USE: the month grid, which is the only way to mark a day you missed,
          and the archive. Today is for capture and for fixing the record. */}
      <CollapsibleSection title="Month & archive" subtitle="backfill a missed day, and habits you have retired" defaultOpen={false} stickyKey="trackers.deepAnalytics">
        {/* THE MONTH GRID, moved rather than deleted.
            It listed every habit name a second time, directly under the rows
            that already name them — the duplication reported on
            `?day=2026-09-22` (Caffeine twice, Water 2L three times). But it is
            where you see the Tuesday you missed, so deleting it would trade a
            cosmetic complaint for a real loss. Folded, the page names each
            habit once by default and the month is one click away.

            Its cells are marks since the sub-screen review (31 16px buttons a
            row). "Open a day" is the one control: it moves Today to that day
            and opens the Day tab, whose habit tiles tick it, numbers included. */}
      <Card band
        title="Habit & intake tracker"
        subtitle={`${prettyMonth(ym)}, open a day to mark it`}
        right={
          /* `flex-wrap`, because `Card` cannot wrap a cluster it does not own:
             its `right` slot arrives as a single flex item, so capping the
             wrapper at `max-w-full` only decided *where* a 420px child
             overflows, not whether it did — with `justify-end` it moved from
             off the right edge to off the left one. Seven controls do not fit
             on a 390px row and the row has to say so itself. */
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!radial && layout === 'classic' && (
              <select
                aria-label="Open a day to mark it"
                value=""
                onChange={(e) => { if (!e.target.value) return; setDay(e.target.value); navigate('today') }}
                className="h-11 rounded-control border border-line-strong bg-ink-0 px-3 text-body text-fg-1"
              >
                <option value="">Open a day</option>
                {days.filter((d) => d <= today).reverse().map((d) => <option key={d} value={d}>{prettyDay(d)}</option>)}
              </select>
            )}
            {!radial && layout === 'classic' && <Segmented value={viewMode} onChange={setViewMode} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />}
            {!radial && (
              <div className="inline-flex overflow-hidden rounded-card border border-line-strong">
                {([
                  { id: 'classic', icon: <Icon as={SquaresFour} size="sm" />, title: 'Grid' },
                  { id: 'cards', icon: <Icon as={GridFour} size="sm" />, title: 'Cards (heatmap grids)' },
                  { id: 'activity', icon: <Icon as={PersonSimpleRun} size="sm" />, title: 'Activity' },
                  { id: 'routine', icon: <Icon as={Clock} size="sm" />, title: 'Routine (by time of day)' },
                ] as const).map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setSettings({ trackerLayout: o.id })}
                    aria-label={`${o.title} layout`}
                    aria-pressed={layout === o.id}
                    title={o.title}
                    className="min-h-11 min-w-11 px-2 py-2"
                    /* Neutral fill, not mauve. The page is allowed one
                       accent-filled control and it belongs to "Add habit"; a
                       layout switcher that also fills with accent makes two,
                       and then neither reads as the thing to do. */
                    style={{ background: layout === o.id ? cat('surface1') : 'transparent', color: layout === o.id ? cat('text') : cat('subtext1') }}
                  >{o.icon}</button>
                ))}
              </div>
            )}
            <Button variant="secondary" onClick={() => setRadial((v) => !v)} aria-label="Toggle wheel view" title={radial ? 'Grid view' : 'Wheel view'} className="press-3d">{radial ? <Icon as={SquaresFour} size="sm" /> : <Icon as={RadioButton} size="sm" />}</Button>
            <Button variant="secondary" onClick={() => setShowSettings((v) => !v)} aria-label="Tracker settings" title="Tracker settings" className="press-3d"><Icon as={FadersHorizontal} size="sm" /></Button>
          </div>
        }
      >
        {showSettings && (
          <div className="mb-3 flex flex-wrap gap-4 rounded-card bg-ink-2 p-3 text-body">
            <Seg label="Density" options={[['comfortable', 'Comfortable'], ['compact', 'Compact']]} value={s.trackerDensity ?? 'comfortable'} onChange={(v) => setSettings({ trackerDensity: v as 'comfortable' | 'compact' })} />
            <Check label="Hide weekends" on={!!s.trackerHideWeekends} onClick={() => setSettings({ trackerHideWeekends: !s.trackerHideWeekends })} />
            <Check label="Show archived" on={!!s.trackerShowArchived} onClick={() => setSettings({ trackerShowArchived: !s.trackerShowArchived })} />
          </div>
        )}

        {visibleHabits.length === 0 ? (
          <Empty>No habits yet · add one below.</Empty>
        ) : radial ? (
          <RadialTracker
            habits={visibleHabits}
            habitLog={data.habitLog}
            habitValues={data.habitValues}
            days={monthDays(ym)}
            today={today}
          />
        ) : layout === 'routine' ? (
          <RoutineTimeline
            habits={visibleHabits}
            data={data}
            today={today}
            onToggle={toggleHabit}
            onSetValue={setHabitValue}
            onEdit={setViewing}
          />
        ) : layout === 'cards' ? (
          <GridCardsLayout
            habits={visibleHabits}
            data={data}
            today={today}
            onToggle={toggleHabit}
            onSetValue={setHabitValue}
            onEdit={setViewing}
          />
        ) : layout === 'activity' ? (
          <ActivityLayout
            habits={visibleHabits}
            data={data}
            today={today}
            onToggle={toggleHabit}
            onSetValue={setHabitValue}
            onEdit={setViewing}
            onReorder={reorderHabits}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-label">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-ink-1 p-1 text-left font-normal text-fg-2">Habit</th>
                  {days.map((d) => (
                    <th key={d} className={`p-1 text-center font-normal ${d === today ? 'text-sec-text' : 'text-fg-2'}`}>{Number(d.slice(8))}</th>
                  ))}
                  <th className="p-1 pr-2 text-fg-2">%</th>
                </tr>
              </thead>
              <tbody>
                {CATEGORIES.filter((c) => visibleHabits.some((h) => h.category === c)).map((category) => (
                  <CategoryRows
                    key={category}
                    category={category}
                    habits={visibleHabits.filter((h) => h.category === category).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))}
                    days={days}
                    today={today}
                    weekStart={weekStart}
                    cell={cell}
                    data={data}
                    onEdit={setViewing}
                    onReorder={reorderHabits}
                    collapsed={collapsedCats.has(category)}
                    onToggleCollapse={() => setCollapsedCats((cur) => { const n = new Set(cur); if (n.has(category)) n.delete(category); else n.add(category); return n })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

      </Card>
        <ArchivedHabits />
      </CollapsibleSection>
      </>) : undefined}
    />

    {/* Overlays, not page content — siblings of the zones rather than inside
        one, so neither the sticky measurement nor the zone grid ever sees them. */}
        {viewing && data.habits.find((h) => h.id === viewing) && (
          <HabitDetail
            habit={data.habits.find((h) => h.id === viewing)!}
            data={data}
            onClose={() => setViewing(null)}
            onEdit={() => { setEditing(viewing); setViewing(null) }}
          />
        )}
        {editing && <HabitEditor habit={data.habits.find((h) => h.id === editing)!} onClose={() => setEditing(null)} />}
    </>
  )
}

/** Browser for archived habits · restore or delete for good. */
function ArchivedHabits() {
  const confirm = useConfirm()
  const { data, updateHabit, removeHabit } = useJournal()
  const archived = data.habits.filter((h) => h.archived)
  if (archived.length === 0) return null
  return (
    <Card band title="Archived habits" subtitle="Out of the grid, restore any time" collapsible>
      <ul className="flex flex-wrap gap-2">
        {archived.map((h) => (
          <li key={h.id} className="inline-flex items-center gap-2 rounded-pill bg-ink-2 px-2 py-1 text-body">
            <span style={{ color: onRaised(h.color) }}>●</span>
            <span className="text-fg-1">{h.emoji ? `${h.emoji} ` : ''}{h.name}</span>
            <Button variant="ghost" onClick={() => updateHabit(h.id, { archived: false })} className="min-h-11 px-2 text-label text-green">restore</Button>
            <Button variant="ghost" size="icon" onClick={async () => { if (await confirm({
              title: `Delete “${h.name}”?`,
              description: 'The habit and its entire tracked history are deleted. This cannot be undone.',
              confirmLabel: 'Delete habit', destructive: true,
            })) removeHabit(h.id) }} aria-label={`Delete ${h.name}`} className="size-11 text-fg-2 hover:text-red">×</Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ── Settings popover helpers ─────────────────────────────────────────────────
function Seg({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-1 text-label text-fg-2">{label}</p>
      <div className="flex gap-1">
        {options.map(([v, l]) => (
          <button key={v} onClick={() => onChange(v)} aria-pressed={value === v} className="min-h-11 rounded px-3 py-1 text-label" style={{ background: value === v ? cat('sec') : cat('surface0'), color: value === v ? onAccent(cat('sec')) : cat('subtext1') }}>{l}</button>
        ))}
      </div>
    </div>
  )
}
function Check({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={on} className="flex min-h-11 items-center gap-2 text-body text-fg-1">
      <span className={`relative h-5 w-9 rounded-control transition-colors ${on ? 'bg-sec-fill' : 'bg-ink-3'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-control bg-crust transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  )
}

