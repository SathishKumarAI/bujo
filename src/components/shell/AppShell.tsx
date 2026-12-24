import { useEffect, useState, type ReactNode } from 'react'
import { OPEN_QUICK_ADD, OPEN_RELAY } from '../../lib/panelEvents'
import { TooltipProvider } from '../ui/tooltip'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { TopBar } from './TopBar'
import { PageHeader } from './PageHeader'
import { BottomNav } from './BottomNav'
import { CaptureBar } from '../CaptureBar'
import { MilestoneToast } from '../MilestoneToast'
import { ServerSync } from '../ServerSync'
import { SectionBar } from './SectionBar'
import { AccountSync } from '../AccountSync'
import { Toasts } from '../Toasts'
import { VoiceAgent } from '../VoiceAgent'
import { CaptureReceipt } from '../CaptureReceipt'
import { ShortcutHelp } from '../ShortcutHelp'
import { useHotkeys, useLeaderKey } from '../../lib/useHotkeys'
import { useCursor } from './cursor'
import { inkDay, msToMidnight } from '../../lib/dayInk'
import { todayISO } from '../../lib/date'
import { useDevice } from './device'
import { useHeaderHeight } from './useHeaderHeight'
import { EXTRA_JUMPS, landingOf, sectionOf, sectionsShown, type SectionGates } from './sections'
import type { ViewId } from './viewChrome'

/** Phone pages drawn without the bottom tab bar: the workout days. */
const NO_TAB_BAR: ViewId[] = ['program', 'pullups', 'homeworkout']
import { setActiveInkDay, setActiveSection } from '../../lib/colors'
import { useFocusTimerRunner } from '../../lib/useFocusTimerRunner'

/**
 * Owns the page frame and the global quick-add dialog.
 *
 * **Desktop, since 2026-12-22 (round two):** `SectionBar` across the top,
 * then the colored `PageHeader`, the capture receipt and `<main>`. Both are
 * `hidden md:*`; below `md` the phone frame is unchanged: `TopBar` (which
 * hands off to `PhoneTopBar`) plus `BottomNav`. `SideRail`, the left rail
 * this frame was a row around, is deleted.
 *
 * What this frame still does NOT have, from PR #120, and should not grow back:
 *
 * - **collapse and auto-hide** — two settings and a hover-edge overlay that
 *   existed only to win back the 240px the old rail was spending.
 * - **the mobile drawer and its scrim** — `BottomNav` already puts all five
 *   sections one thumb-tap away, so the drawer was a second way to the same
 *   place, behind an extra tap.
 */
export function AppShell({
  gates,
  view,
  onNavigate,
  onCommand,
  children,
}: {
  gates: SectionGates
  view: ViewId
  onNavigate: (id: ViewId) => void
  onCommand: () => void
  children: ReactNode
}) {
  const [quickOpen, setQuickOpen] = useState(false)
  // Text handed over by Search or add's "Change details", so the field editor
  // opens on the sentence already typed.
  const [quickText, setQuickText] = useState('')
  const [talkOpen, setTalkOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const { day } = useCursor()
  // The focus timer's single completion owner. Mounted here because the
  // shell is the one place guaranteed to exist exactly once — both the rail
  // control and the Focus page render the same store, and either of them
  // handling the end of a block would log the session twice.
  useFocusTimerRunner()

  const isMobile = useDevice() === 'mobile'
  // A workout on a phone is "do it, log it, leave" (owner, 2026-11-14: the
  // bottom bar is not needed there). The top bar's menu and page picker
  // still go anywhere; the bar's 5rem goes back to the exercises.
  const tabBar = isMobile && !NO_TAB_BAR.includes(view)

  // No rail since the round two top bar (`SectionBar`, 2026-12-22), so no
  // rail toggle and no Ctrl+B. `settings.railHidden` stays in the saved
  // format, unread.
  useHeaderHeight()

  // `<html data-section>` picks the section color (`styles/sections.css`).
  // A page outside the five sections, Settings among them, uses Insights'.
  const section = sectionOf(view) ?? 'insights'
  // The JS half (`cat('sec')`, for charts), set before the page renders.
  setActiveSection(section)
  useEffect(() => {
    document.documentElement.dataset.section = section
  }, [section])

  // `<html data-day>` picks the Cadence theme's ink (`lib/dayInk.ts`): the day
  // being viewed on Today, the real day everywhere else, moved at midnight.
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    const t = setTimeout(() => setToday(todayISO()), msToMidnight())
    return () => clearTimeout(t)
  }, [today])
  const ink = inkDay(view === 'today' ? day : today)
  // The JS half (`cat()` under Cadence), set before the page renders.
  setActiveInkDay(ink)
  useEffect(() => {
    document.documentElement.dataset.day = ink
  }, [ink])

  // Single-key shortcuts. ⌘K (palette) and ⌘Z (undo) are chords, so they stay
  // where they are — these are the bare keys, which need the typing/dialog
  // guards that useHotkeys provides.

  // Search or add opens the two older tools it does not replace on its own:
  // Quick add's templates and field editor, and Ask Relay's several-at-once.
  useEffect(() => {
    const quick = (e: Event) => { setQuickText(e instanceof CustomEvent && typeof e.detail === 'string' ? e.detail : ''); setQuickOpen(true) }
    const talk = () => setTalkOpen(true)
    window.addEventListener(OPEN_QUICK_ADD, quick)
    window.addEventListener(OPEN_RELAY, talk)
    return () => { window.removeEventListener(OPEN_QUICK_ADD, quick); window.removeEventListener(OPEN_RELAY, talk) }
  }, [])

  useHotkeys({
    n: onCommand,
    '?': () => setHelpOpen(true),
  })

  // `g` then a destination - jump without lifting your hands.
  //
  // The five section keys are BUILT FROM `SECTIONS`, not listed here, because
  // the `?` sheet (`ShortcutHelp`) lists them from the same table: a
  // hand-written copy drifted (it offered `g s` for a Stats page that has no
  // chord). `landingOf` is the same resolver the top bar link uses, so the
  // chord and the click land on the same view, including when a gate hides the
  // section’s first tab.
  //
  // The rest are destinations with no rail row of their own and no hint drawn.
  // They are spread SECOND, so a collision would silently override a section
  // key and the rail would advertise a chord that goes elsewhere — which is why
  // `sections.test.ts` asserts the two halves are disjoint.
  useLeaderKey('g', {
    ...Object.fromEntries(sectionsShown(gates).map((s) => [s.jump, () => onNavigate(landingOf(s.id, gates))])),
    ...Object.fromEntries(Object.entries(EXTRA_JUMPS).filter(([, v]) => gates.shown?.(v) ?? true).map(([k, v]) => [k, () => onNavigate(v)])),
  })

  return (
    <TooltipProvider delayDuration={150}>
    <div className="flex min-h-screen flex-col">
      {/* First focusable element on the page: a keyboard user lands here and can
          jump straight past the top bar to the content. Off-screen until
          focused. Listed as a known gap in docs/design/ACCESSIBILITY.md. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-card focus:bg-ink-1 focus:px-3 focus:py-2 focus:text-body focus:text-fg-1 focus:outline-2 focus:outline-sec-text"
      >
        Skip to content
      </a>
      {/* THE SHELL IS A ROW, and the header lives INSIDE the content column.

          It was a column: two full-width header rows stacked above a row that
          held the rail and the page. That put two chrome bands across the
          whole window and left the rail’s own top 103px blank, while the
          title row’s right ~1100px was blank in turn — reported as "the top
          bar and the sidebar are conflicting and wasting space", and both
          halves of that are literally true: the bar and the rail each spent a
          band saying where you are, and each band was mostly empty.

          Now the rail starts at y=0 and carries the brand at its head, which
          is where a product shell puts it, and the header is one row over the
          content column only. Nothing is duplicated and nothing is lost — the
          same controls, measured from a different origin.

          Below `md` this is unchanged: the rail is `hidden md:flex`, so the
          row has one child and the header spans it exactly as before. */}
      <div className="flex min-h-screen">

        {/* `min-w-0` is load-bearing and was not needed before this row
            existed. A flex item’s `min-width: auto` resolves to its
            *min-content* width unless the box is a scroll container — and
            `overflow-x: clip` is explicitly not one (`hidden` would be). So
            the moment this column became a flex-row item it stopped being
            able to be narrower than its widest child: measured at a 501px
            viewport, `document.body.scrollWidth` read **1245**, a page-wide
            horizontal scrollbar on every view, with `overflow-x-clip`
            clipping nothing because the box it clips had itself grown. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <SectionBar view={view} gates={gates} onNavigate={onNavigate} onCommand={onCommand} />
          <TopBar
            view={view}
            gates={gates}
            onNavigate={onNavigate}
            onQuickAdd={onCommand}
          />

          {/* Under the header, above the page: what the last capture wrote, on
              the page it wrote it to. Outside `main` so it is not inside
              whichever view the capture sent us to — it belongs to the shell,
              like the banners. */}
          {/* Desktop only, and INSIDE the content column — the top bar above
              is `md:hidden` now. It carries the page title, the date cursor
              and, while the rail is away, the control that brings it back.
              See docs/handoff/SHELL-ONE-CHROME.md. */}
          <PageHeader view={view} gates={gates} onNavigate={onNavigate} />

          <CaptureReceipt />

          {/* `overflow-x-clip`, NOT `overflow-x-hidden`. `hidden` on one axis
              forces the other to compute `auto`, which made `<main>` a scroll
              container — and a `position: sticky` child sticks to its nearest
              scrolling ancestor, not the viewport. `<main>` grows with its
              content instead of scrolling, so that scrollport never moves and
              every sticky-under-the-header element in the app was silently
              inert: Mindset’s `LibraryBar`, Today’s mobile `CaptureBar`, and
              the page contract’s act column. Measured, not read: the bar sat
              at -544px after scrolling past it, instead of clamping to
              `--header-h`. `clip` does the same visual job without creating a
              scrollport.
              Extra bottom padding on mobile clears the fixed bottom nav. */}
          <main
            id="main"
            className={`min-w-0 flex-1 overflow-x-clip p-4 sm:p-6 ${tabBar ? 'pb-24' : 'pb-6'}`}
          >
            {children}
          </main>
        </div>
      </div>

      {tabBar && <BottomNav view={view} gates={gates} onNavigate={onNavigate} />}

      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quick add</DialogTitle>
          </DialogHeader>
          <CaptureBar key={quickText} date={day} initial={quickText} onAdded={() => setQuickOpen(false)} />
        </DialogContent>
      </Dialog>
      <VoiceAgent open={talkOpen} onClose={() => setTalkOpen(false)} date={day} />
      <ShortcutHelp open={helpOpen} onClose={() => setHelpOpen(false)} gates={gates} />
      <MilestoneToast />
      <Toasts />
      <ServerSync />
      {/* Renders nothing and does nothing unless a Supabase project is
          configured, someone is signed in, and a passphrase exists. */}
      <AccountSync />
    </div>
    </TooltipProvider>
  )
}
