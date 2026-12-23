import { MagnifyingGlass } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { SectionNav } from './SectionNav'
import type { SectionGates } from './sections'
import type { ViewId } from './viewChrome'
import { SEARCH_KEY } from '../../lib/platform'

/**
 * THE DESKTOP TOP BAR (round two redesign, step 3; 52px since the sub-screen
 * review's "Smaller top bars", 2026-12-22).
 *
 * Owns: the one row of navigation from `md` up. The word Cadence, a "Search or
 * add" field, then the five sections and Settings (`SectionNav`) at the right.
 * Does NOT own the page's title or tabs (`PageHeader`), or the phone header
 * (`PhoneTopBar`, unchanged).
 *
 * The corner account menu with its suggestion badge is gone (review, "Top
 * bar"). Where its items are now, each one step from any page:
 *
 * | Item | Now |
 * |---|---|
 * | Suggestions (the badge) | Today's Next up (`views/today/nextUp.ts`) |
 * | Account and sync, theme | Settings' Account and Appearance tabs |
 * | Help, Undo, Redo | the foot of every Settings tab (`SettingsFoot`); Ctrl+Z and Ctrl+Y still work |
 * | Command palette | this bar's Search or add; Ctrl+K and `n` still open it |
 *
 * Search or add looks like a field and is a button: it opens the same dialog.
 * The visible field is 36px; the button around it is 44px, the target floor.
 */
export function SectionBar({
  view,
  gates,
  onNavigate,
  onCommand,
}: {
  view: ViewId
  gates: SectionGates
  onNavigate: (id: ViewId) => void
  onCommand: () => void
}) {
  return (
    // Inline, because `.app-header`'s unlayered safe-area padding (`index.css`)
    // beats a utility and took 10px of the 52 from the nav targets.
    <header className="app-header sticky top-0 z-30 hidden h-13 items-stretch gap-4 border-b border-line bg-card px-6 md:flex" style={{ paddingTop: 0 }}>
      <span className="shrink-0 self-center text-title font-bold tracking-tight text-fg-1">Cadence</span>
      <button
        type="button"
        onClick={onCommand}
        title={`Search or add (${SEARCH_KEY}, or n)`}
        className="group flex h-11 max-w-[22rem] min-w-11 flex-1 items-center self-center"
      >
        <span className="flex h-9 w-full items-center gap-2 rounded-control bg-ink-2 px-3 text-body text-fg-2 group-hover:text-fg-1">
          <Icon as={MagnifyingGlass} size="md" />
          <span className="truncate">Search or add</span>
        </span>
      </button>
      <div className="ml-auto flex shrink-0">
        <SectionNav view={view} gates={gates} onNavigate={onNavigate} />
      </div>
    </header>
  )
}
