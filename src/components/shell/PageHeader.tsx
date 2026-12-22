import { DateNav } from './topbar/DateNav'
import { setHeaderSlot, useHeaderTitle } from './barSlot'
import { SectionTabs } from './SectionTabs'
import { TrainRow } from './TrainRow'
import type { SectionGates } from './sections'
import { VIEW_CHROME, type ViewId } from './viewChrome'

/**
 * THE COLORED PAGE HEADER, desktop only (round two redesign, step 3,
 * 2026-12-22).
 *
 * Owns: the page's one visible `h1`, its subtitle, the section's tabs and the
 * date cursor, on the section's deep color (`.page-banner` in
 * `styles/sections.css`). Does NOT own the navigation between sections
 * (`SectionBar`) or anything below `md`, where `PhoneTopBar` still owns the
 * title, tab strip and date. The boundary is CSS `md`, as the old rail's was,
 * not `useDevice()`: a touch tablet at 768 to 1023px is "mobile" there, and
 * `PhoneTopBar` is `md:hidden`, so a device gate left it with no navigation.
 *
 * The brief: "Every page starts with a colored header: where you are, where
 * things stand, the next action, and the tabs." The title and tabs are here
 * now; "where things stand" and "the next action" are per page, and come with
 * each page's own step.
 *
 * Not sticky. It scrolls away with the page; the top bar above it stays.
 * Not `.app-header` either: `--header-h` is the sticky chrome a sticky child
 * must clear, and this is no longer chrome that stays.
 *
 * On a Body training page the row of training buttons (`TrainRow`) sits
 * under it; the header's one "Train" tab stands for all of them.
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
      <div className="page-banner shell-fluid mx-auto flex w-full flex-col gap-4 rounded-[1.5rem] p-6 lg:p-8">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-display leading-tight font-bold tracking-tight">{title}</h1>
            {/* No static subtitle (2026-12-22): "where things stand" is the
                page's own status line, `PageHeaderSlot`, just below. The
                subtitle text stays in `viewChrome` for search and help. */}
            {/* The page's status line and next action (`PageHeaderSlot`). */}
            <div ref={setHeaderSlot} className="mt-3 empty:hidden" />
          </div>
          {dateNav && (
            // The cursor's own controls draw in page colors, so they sit on a
            // card-colored pill rather than on the deep ground.
            <div className="shrink-0 rounded-control bg-card p-1 text-fg-1">
              <DateNav view={view} mode={dateNav} />
            </div>
          )}
        </div>
        <SectionTabs view={view} gates={gates} onNavigate={onNavigate} banner />
      </div>
      <TrainRow view={view} onNavigate={onNavigate} />
    </div>
  )
}
