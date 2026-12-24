import { DateNav } from './topbar/DateNav'
import { PageHelp } from './PageHelp'
import { setHeaderActionSlot, setHeaderSlot, useHeaderTitle } from './barSlot'
import { SectionTabs } from './SectionTabs'
import { TrainRow } from './TrainRow'
import type { SectionGates } from './sections'
import { VIEW_CHROME, type ViewId } from './viewChrome'

/**
 * THE COLORED PAGE HEADER, desktop only (round two redesign, step 3; one row
 * since the sub-screen review's "Smaller top bars", 2026-12-22).
 *
 * Owns: the page's one visible `h1`, its status line, the section's tabs, the
 * date cursor and the one action, on the section's deep color (`.page-banner`
 * in `styles/sections.css`). Does NOT own the navigation between sections
 * (`SectionBar`) or anything below `md`, where `PhoneTopBar` still owns the
 * title, tab strip and date. The boundary is CSS `md`, as the old rail's was,
 * not `useDevice()`: a touch tablet at 768 to 1023px is "mobile" there, and
 * `PhoneTopBar` is `md:hidden`, so a device gate left it with no navigation.
 *
 * One row of about 84px: the 24px title with the status line under it on the
 * left; the tabs, the date cursor and the action on the right. The right
 * group wraps under the title only when the two do not fit side by side
 * (`flex-wrap`, and the left group's 16rem basis). It was about 200px tall
 * with the tabs on a row of their own.
 *
 * Not sticky. It scrolls away with the page; the top bar above it stays.
 * Not `.app-header` either: `--header-h` is the sticky chrome a sticky child
 * must clear, and this is no longer chrome that stays.
 *
 * On a Body training page the row of training buttons (`TrainRow`) sits
 * under it, unchanged; the header's one "Train" tab stands for all of them.
 *
 * Beside the title, the page's "How this works" button (`PageHelp.tsx`).
 *
 * Today keeps its own day stepper (`DayMasthead`), so the cursor is not drawn
 * here for it, as before.
 */
export function PageHeader({ view, gates, onNavigate }: {
  view: ViewId
  gates: SectionGates
  onNavigate: (id: ViewId) => void
}) {
  const chrome = VIEW_CHROME[view]
  // A page may set its own title (`PageHeaderSlot` `title`): Today's date.
  const title = useHeaderTitle() ?? chrome.title
  const dateNav = chrome.dateNav && view !== 'today' ? chrome.dateNav : undefined
  return (
    // `shell-fluid`, the cap most pages use (`styles/layout.css`), so the
    // header's edges line up with the cards under it.
    <div className="hidden px-6 pt-6 md:block">
      <div className="page-banner shell-fluid mx-auto flex w-full flex-wrap items-center gap-x-6 gap-y-3 rounded-[1.25rem] px-6 py-4">
        <div className="min-w-0 flex-[1_1_16rem]">
          {/* "How this works" (`PageHelp`) beside the title, never under it:
              on the colored banner it says "Help" and takes no height
              (`.page-banner .page-help-btn` in `styles/sections.css`), since
              the row is full there (mocha Today at 1440: 433 + 675 + 24 gap =
              1132 of 1132px, so the actions area had no room either). */}
          <div className="page-title-row flex items-center gap-x-4">
            <h1 className="text-[1.5rem] leading-tight font-bold tracking-tight">{title}</h1>
            <PageHelp view={view} onNavigate={onNavigate} guideOn={gates.shown?.('guides') ?? true} covered={gates.covered} />
          </div>
          {/* No static subtitle: "where things stand" is the page's own
              status line (`PageHeaderSlot`). The subtitle text stays in
              `viewChrome` for search and help. */}
          <div ref={setHeaderSlot} className="mt-1 empty:hidden" />
        </div>
        <div className="flex max-w-full flex-wrap items-center justify-end gap-3 empty:hidden">
          <SectionTabs view={view} gates={gates} onNavigate={onNavigate} banner />
          {dateNav && (
            // The cursor's own controls draw in page colors, so they sit on a
            // card-colored pill rather than on the deep ground.
            <div className="shrink-0 rounded-control bg-card p-1 text-fg-1">
              <DateNav view={view} mode={dateNav} />
            </div>
          )}
          {/* The page's one action (`PageHeaderSlot`), drawn white. */}
          <div ref={setHeaderActionSlot} className="banner-action flex shrink-0 flex-wrap items-center gap-3 empty:hidden" />
        </div>
      </div>
      <TrainRow view={view} onNavigate={onNavigate} />
    </div>
  )
}
