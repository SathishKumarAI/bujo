import { MagnifyingGlass } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { hrefFor } from '../../lib/deepLink'
import { Button } from '../ui/button'
import { AccountMenu } from './AccountMenu'
import { SectionNav } from './SectionNav'
import type { SectionGates } from './sections'
import type { ViewId } from './viewChrome'

/**
 * THE DESKTOP TOP BAR (round two redesign, step 3, 2026-12-22).
 *
 * Owns: the one row of navigation from `md` up. The word Cadence, the five
 * sections (`SectionNav horizontal`), Search or add, Settings, and the corner
 * menu. Does NOT own the page's title or tabs (`PageHeader`), or the phone
 * header (`PhoneTopBar`, unchanged).
 *
 * It replaces `SideRail`. What the rail carried and where it is now:
 * sections here; tabs in the colored `PageHeader`; the focus timer on Mind,
 * Focus; the sync pill in Settings, Sync; the streak in Insights. The corner
 * menu stays until its items move to Settings (brief, "Account menu").
 *
 * Search or add is `secondary`, not `primary`: the one filled button on a
 * screen belongs to the page, and this bar is on every page.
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
    <header className="app-header sticky top-0 z-30 hidden h-16 items-center gap-4 border-b border-line bg-card px-6 md:flex">
      <span className="shrink-0 text-title font-bold tracking-tight text-fg-1">Cadence</span>
      <div className="flex min-w-0 flex-1 justify-center">
        <SectionNav view={view} gates={gates} onNavigate={onNavigate} horizontal />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="secondary" onClick={onCommand} title="Search or add (Ctrl+K, or n)">
          <Icon as={MagnifyingGlass} size="sm" /> Search or add
        </Button>
        <a
          href={hrefFor('settings')}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            onNavigate('settings')
          }}
          aria-current={view === 'settings' ? 'page' : undefined}
          className="inline-flex min-h-11 items-center rounded-control px-3 font-medium text-fg-1 hover:bg-ink-2 aria-[current=page]:bg-sec-soft aria-[current=page]:text-sec-text"
        >
          Settings
        </a>
        <AccountMenu view={view} onNavigate={onNavigate} onCommand={onCommand} />
      </div>
    </header>
  )
}
