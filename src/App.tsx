import { getSyncPassphrase } from './lib/syncSecret'
import { consumeAuthError } from './lib/supabase'
import { notify } from './lib/notify'
import { lazy, Suspense, useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { migrate } from './lib/storage'
import { resolveIncoming, CONFLICT_PROMPT } from './lib/conflict'
import { useConfirm } from './components/ConfirmDialog'
import { pushCloud, pullCloud } from './lib/bujocloud'
import { useJournal } from './store'
import { Today } from './views/Today'
import { ReminderBanner } from './components/ReminderBanner'
import { SyncIndicator } from './components/SyncIndicator'
import { AuthReturnReport } from './components/AuthReturnReport'
import { ExploreBanner } from './components/ExploreBanner'
import { SkeletonView } from './components/Skeleton'
import { OfflineBanner } from './components/OfflineBanner'
import { StorageBanner } from './components/StorageBanner'
import { CommandPalette } from './components/CommandPalette'
import { Onboarding, onboarded } from './components/Onboarding'
import { Welcome } from './views/Welcome'
import { hasFolder, restoreFolder, saveToFolder, loadFromFolder } from './lib/fscloud'
import { AppShell } from './components/shell/AppShell'
import { CursorProvider, DeepLinkSync } from './components/shell/cursor'
import { readDeepLink, onRouteChange } from './lib/deepLink'
import { SECTIONS, tabsOf, type SectionGates } from './components/shell/sections'
import { setPrimaryScope } from './lib/onePrimary'
import { DeviceProvider, useDevice } from './components/shell/device'
import { NavProvider, useNav } from './components/shell/nav'
import { PageHelp } from './components/shell/PageHelp'
import { CaptureReceiptProvider } from './components/CaptureReceipt'
import { useHealthAutoFetch } from './components/settings/useHealthConnect'
import type { ViewId } from './components/shell/viewChrome'
// All non-landing views are code-split so the initial bundle only ships Today +
// Account (the gate). Each view (and its recharts/feature-card weight) loads on
// first navigation behind the <Suspense> fallback below.
const Trackers = lazy(() => import('./views/Trackers').then((m) => ({ default: m.Trackers })))
const Cycle = lazy(() => import('./views/Cycle').then((m) => ({ default: m.Cycle })))
const Pullups = lazy(() => import('./views/Pullups').then((m) => ({ default: m.Pullups })))
const Pickleball = lazy(() => import('./views/Pickleball').then((m) => ({ default: m.Pickleball })))
const Monthly = lazy(() => import('./views/Monthly').then((m) => ({ default: m.Monthly })))
const Fitness = lazy(() => import('./views/Fitness').then((m) => ({ default: m.Fitness })))
const Gym = lazy(() => import('./views/Gym').then((m) => ({ default: m.Gym })))
const Program = lazy(() => import('./views/Program').then((m) => ({ default: m.Program })))
const Nutrition = lazy(() => import('./views/Nutrition').then((m) => ({ default: m.Nutrition })))
const HomeWorkout = lazy(() => import('./views/HomeWorkout').then((m) => ({ default: m.HomeWorkout })))
const Challenges = lazy(() => import('./views/Challenges').then((m) => ({ default: m.Challenges })))
const Focus = lazy(() => import('./views/Focus').then((m) => ({ default: m.Focus })))
const Collections = lazy(() => import('./views/Collections').then((m) => ({ default: m.Collections })))
const Reading = lazy(() => import('./views/Reading').then((m) => ({ default: m.Reading })))
const Coaching = lazy(() => import('./views/Coaching').then((m) => ({ default: m.Coaching })))
const Mindset = lazy(() => import('./views/Mindset').then((m) => ({ default: m.Mindset })))
const Plan = lazy(() => import('./views/Plan').then((m) => ({ default: m.Plan })))
const Goals = lazy(() => import('./views/Goals').then((m) => ({ default: m.Goals })))
const Insights = lazy(() => import('./views/Insights').then((m) => ({ default: m.Insights })))
// Insights' category tabs: one component, one view id per tab (`sections.ts`).
const insightsTab = (tab: 'mood' | 'habits' | 'body' | 'tasks' | 'records') =>
  lazy(() => import('./views/Insights').then((m) => ({ default: () => <m.Insights tab={tab} /> })))
const NoFap = lazy(() => import('./views/NoFap').then((m) => ({ default: m.NoFap })))
const History = lazy(() => import('./views/History').then((m) => ({ default: m.History })))
const Guides = lazy(() => import('./views/Guides').then((m) => ({ default: m.Guides })))
const Help = lazy(() => import('./views/Help').then((m) => ({ default: m.Help })))
const KitchenSink = lazy(() => import('./views/KitchenSink').then((m) => ({ default: m.KitchenSink })))
const Settings = lazy(() => import('./views/Settings').then((m) => ({ default: m.Settings })))

// Today's tabs: one component, one view id per tab (`sections.ts`), eager
// like Today itself because it is the landing view.
const TodayCheckin = () => <Today tab="checkin" />
const TodayTasks = () => <Today tab="tasks" />
const TodayNotes = () => <Today tab="notes" />
const TodayTrends = () => <Today tab="trends" />

const VIEWS: Record<ViewId, React.ComponentType> = {
  today: Today, 'today-checkin': TodayCheckin, 'today-tasks': TodayTasks, 'today-notes': TodayNotes, 'today-trends': TodayTrends, monthly: Monthly, trackers: Trackers,
  fitness: Fitness, nutrition: Nutrition, gym: Gym, program: Program, pullups: Pullups, pickleball: Pickleball, homeworkout: HomeWorkout, challenges: Challenges, focus: Focus, plan: Plan, collections: Collections, reading: Reading, goals: Goals,
  insights: Insights,
  'insights-mood': insightsTab('mood'), 'insights-habits': insightsTab('habits'), 'insights-body': insightsTab('body'),
  'insights-tasks': insightsTab('tasks'), 'insights-records': insightsTab('records'),
  cycle: Cycle, recovery: NoFap, coaching: Coaching, mindset: Mindset, history: History, guides: Guides, help: Help,
  'kitchen-sink': KitchenSink,
  settings: Settings,
}

export default function App() {
  const { data, replaceAll } = useJournal()
  // Connected devices: finish an OAuth return, fetch what is due. After the
  // first paint, and only when something is connected (`useHealthConnect.ts`).
  useHealthAutoFetch()
  // A failed Google redirect lands back on whatever view it left from, so this
  // belongs here and not in `AccountCard` — the card may not be mounted, and
  // the whole bug was a failure with nowhere to appear. Runs once; it clears
  // the params, so a reload cannot resurrect a stale error.
  useEffect(() => {
    const failure = consumeAuthError()
    if (failure) notify.error(failure.message, failure.detail)
  }, [])
  // Live mirror of `data` so once-on-mount sync handlers compare against the
  // current journal (not the stale mount snapshot) for conflict resolution.
  const dataRef = useRef(data)
  useEffect(() => { dataRef.current = data }, [data])
  // Sync conflicts prompt through the app's own dialog, not window.confirm.
  // Held in a ref because the sync effects below run once on mount and would
  // otherwise capture the first render's callback forever.
  const confirm = useConfirm()
  const askConflict = useCallback(
    () => confirm({ ...CONFLICT_PROMPT, destructive: true }),
    [confirm],
  )
  const askConflictRef = useRef(askConflict)
  useEffect(() => { askConflictRef.current = askConflict }, [askConflict])
  const syncReady = useRef(false)
  // Cloud auto-sync (opt-in): pull once on load, push (debounced) on change.
  useEffect(() => {
    const pass = getSyncPassphrase()
    if (!pass) { syncReady.current = true; return }
    pullCloud(pass)
      .then(async (remote) => { if (remote) { const next = await resolveIncoming(dataRef.current, migrate(remote), askConflictRef.current); if (next) replaceAll(next) } })
      .catch(() => {})
      .finally(() => { syncReady.current = true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const cloudLastSync = useRef('')
  useEffect(() => {
    const pass = getSyncPassphrase()
    if (!pass || !syncReady.current) return
    const snapshot = JSON.stringify(data)
    if (snapshot === cloudLastSync.current) return // echo-guard: we just applied a remote change
    const id = setTimeout(async () => {
      try {
        // Guard against clobbering a newer remote (two devices, same passphrase):
        // pull first; if the remote copy is newer, ADOPT it instead of overwriting.
        const remote = await pullCloud(pass)
        if (remote) {
          const rm = migrate(remote)
          if (rm.updatedAt && (!dataRef.current.updatedAt || rm.updatedAt > dataRef.current.updatedAt)) {
            // UNION, don't clobber. A raw `replaceAll(rm)` here dropped every
            // local-only item this device had never synced (offline edits made
            // before the remote's newer write). `resolveIncoming` cannot prompt
            // on this branch — we already know the remote is strictly newer —
            // so it merges silently.
            const merged = await resolveIncoming(dataRef.current, rm, askConflictRef.current)
            if (merged) { cloudLastSync.current = JSON.stringify(merged); replaceAll(merged) }
            else cloudLastSync.current = JSON.stringify(rm)
            return // adopted remote; do NOT push over it
          }
        }
        // Local is newer (or nothing remote) → safe to push.
        cloudLastSync.current = JSON.stringify(dataRef.current)
        await pushCloud(pass, dataRef.current)
      } catch { /* offline — try again on the next change */ }
    }, 4000)
    return () => clearTimeout(id)
  }, [data])
  const urlView = readDeepLink().view
  const [view, setView] = useState<ViewId>((urlView && urlView in VIEWS ? urlView : 'today') as ViewId)
  // Back / Forward. `writeDeepLink` pushes entries now, so this is what makes
  // them mean something; without it the button would move the URL and not the
  // app, which is why the URL used to be written with `replaceState`.
  useEffect(
    () =>
      onRouteChange((link) => {
        setView((link.view && link.view in VIEWS ? link.view : 'today') as ViewId)
      }),
    [],
  )
  const [paletteOpen, setPaletteOpen] = useState(false)
  // First-run tour: show once after a storage mode is chosen (skips when exploring demo).
  const [showTour, setShowTour] = useState(() => !onboarded())
  // Names the current screen in the dev-only one-primary-per-screen warning.
  setPrimaryScope(view)
  const gated: SectionGates = { cycle: data.settings.cycleTrackerEnabled, nofap: data.settings.nofapEnabled, focused: (data.settings.layout ?? 'focused') === 'focused' }
  // Every tab of every section, not the five section landings. The palette is
  // the one surface with room for all of them, and when the rail went it became
  // the only way to reach Nutrition or Goals without going via their section.
  const destinations = SECTIONS.flatMap((s) => tabsOf(s.id, gated).map((t) => ({ id: t.view as string, label: t.label })))
  const Current = VIEWS[view]
  const zoom = data.settings.zoom ?? 1
  const mode = data.settings.storageMode

  // Restore the picked folder handle on mount (silent — no permission prompt).
  useEffect(() => {
    if (mode === 'folder') restoreFolder(false)
  }, [mode])

  // Auto-save to the cloud folder (debounced) whenever data changes. Same
  // adopt-newer-remote guard as the cloud paths, so a second device syncing the
  // same folder can't be silently overwritten with an older copy.
  const folderLastSync = useRef('')
  useEffect(() => {
    if (mode !== 'folder' || !hasFolder()) return
    const snapshot = JSON.stringify(data)
    if (snapshot === folderLastSync.current) return
    const id = setTimeout(async () => {
      try {
        const remote = await loadFromFolder()
        if (remote) {
          const rm = migrate(remote)
          if (rm.updatedAt && (!dataRef.current.updatedAt || rm.updatedAt > dataRef.current.updatedAt)) {
            // UNION, don't clobber — same fix as the blob path above. Adopting
            // the folder copy raw discarded unsynced local items with no prompt.
            const merged = await resolveIncoming(dataRef.current, rm, askConflictRef.current)
            if (merged) { folderLastSync.current = JSON.stringify(merged); replaceAll(merged) }
            else folderLastSync.current = JSON.stringify(rm)
            return // folder copy is newer → adopt, don't overwrite
          }
        }
        folderLastSync.current = JSON.stringify(dataRef.current)
        await saveToFolder(dataRef.current)
      } catch { /* permission revoked / offline */ }
    }, 1500)
    return () => clearTimeout(id)
  }, [data, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // First run → show the login/welcome gate.
  if (!mode) return <Welcome />


  return (
    <DeviceProvider>
    <CursorProvider>
      <NavProvider navigate={setView}>
      <CaptureReceiptProvider>
      <DeepLinkSync view={view} />
      <CommandPalette
        onNavigate={(id) => setView(id as ViewId)}
        navItems={destinations}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />
      {showTour && !data.settings.explore && <Onboarding onClose={() => setShowTour(false)} />}
      <StorageBanner />
      <OfflineBanner />
      <ExploreBanner />
      <ReminderBanner />
      <SyncIndicator />
      {/* Mounted here, not on the account page, for the same reason
          `consumeAuthError` is called here: when a sign-in goes wrong the user is
          not on the page they started from. COD-293. */}
      <AuthReturnReport />
      <AppShell
        gates={gated}
        view={view}
        onNavigate={setView}
        onCommand={() => setPaletteOpen(true)}
      >
        {/* The outer ceiling every view sits inside, including the handful that
            carry no cap of their own. It was a second, lower number (1600px)
            than the page shells' own, so a shell allowed to grow past it would
            have stopped here with nothing in the class list to explain why.
            One token, read in both places. */}
        <div className="mx-auto max-w-[var(--container-max)]" style={{ zoom }}>
          <Suspense fallback={<SkeletonView />}>
            <ViewFrame view={view}><Current /></ViewFrame>
          </Suspense>
        </div>
      </AppShell>
      </CaptureReceiptProvider>
      </NavProvider>
    </CursorProvider>
    </DeviceProvider>
  )
}

/**
 * The frame every view sits in: `.phone-frame` on a phone (it tightens every
 * card band), nothing on a desktop. A component and not inline in `App`,
 * because `App` renders the `DeviceProvider` and so cannot read it.
 *
 * The desktop used to draw an open-book cover (`.book`, a card-coloured
 * ground with a 36px inset) and a page-turn (`.page-in`) around every view.
 * Retired 2026-12-11 for a utility shell: the cover read as a journal rather
 * than a tool, cost 36px of width on every page, and its gradient ground
 * blinded axe to every contrast failure under it (COD-455). The phone had
 * already dropped both ("keep it clean and neat for the mobile version").
 */
function ViewFrame({ view, children }: { view: ViewId; children: ReactNode }) {
  const nav = useNav()
  // A phone bar that holds the day pill has no room for "Help" beside the
  // page name, so the page carries it at its top instead (`.page-help-inline`
  // in `styles/phone.css` shows exactly one of the two).
  if (useDevice() === 'mobile') return <div key={view} className="phone-frame"><div className="page-help-inline"><PageHelp view={view} onNavigate={nav} compact /></div>{children}</div>
  return <div key={view}>{children}</div>
}
