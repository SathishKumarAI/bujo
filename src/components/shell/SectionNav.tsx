import { SlidersHorizontal, type Icon as IconGlyph } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { hrefFor } from '../../lib/deepLink'
import { landingOf, sectionOf, sectionsShown, type SectionGates } from './sections'
import type { ViewId } from './viewChrome'

/**
 * The five sections and Settings, one row, at the right of the desktop top bar
 * (`SectionBar`).
 *
 * Each is an icon above a 13px label in a 76px wide, 52px tall target; the
 * selected one has a 3px line in its section color under it and no filled
 * pill (sub-screen review, "Smaller top bars", 2026-12-22). The color is
 * `sec-text`, set by `<html data-section>`, which is the current section's.
 *
 * Not rendered below `md`: `BottomNav` carries the same five within thumb
 * reach there. The `g` chords that jump here are listed in the `?` sheet.
 *
 * Real `<a>` elements with `hrefFor`, so Ctrl-click opens a tab, and the a11y
 * gate's `go()` finds each by its exact name in `nav a`.
 */
export function SectionNav({
  view,
  gates,
  onNavigate,
}: {
  view: ViewId
  gates: SectionGates
  onNavigate: (id: ViewId) => void
}) {
  const current = sectionOf(view)
  const items: { id: string; label: string; icon: IconGlyph; target: ViewId; active: boolean }[] = [
    ...sectionsShown(gates).map((s) => ({ id: s.id, label: s.label, icon: s.icon, target: landingOf(s.id, gates), active: current === s.id })),
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal, target: 'settings', active: view === 'settings' },
  ]

  return (
    <nav aria-label="Sections" className="flex min-w-0 items-stretch">
      {items.map((s) => (
        <a
          key={s.id}
          href={hrefFor(s.target)}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            onNavigate(s.target)
          }}
          aria-current={s.active ? 'page' : undefined}
          className={`flex w-19 shrink-0 flex-col items-center justify-center gap-1 border-b-3 pt-[3px] text-label whitespace-nowrap transition-colors ${
            s.active ? 'border-sec-text font-bold text-sec-text' : 'border-transparent font-medium text-fg-2 hover:text-fg-1'
          }`}
        >
          <Icon as={s.icon} size="lg" active={s.active} />
          {s.label}
        </a>
      ))}
    </nav>
  )
}
