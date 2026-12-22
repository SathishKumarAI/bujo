import type { Icon as IconGlyph } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { hrefFor } from '../../lib/deepLink'
import { SECTIONS, landingOf, sectionOf, type SectionGates } from './sections'
import type { ViewId } from './viewChrome'

/**
 * The five sections, one row, in the desktop top bar (`SectionBar`).
 *
 * The current section is filled with its own color (`sec-fill`, set by
 * `<html data-section>`), the round two redesign's "the selected one is filled
 * with its section color". It was the rail's stacked list until 2026-12-22;
 * that form went with `SideRail`, so there is one layout and one caller.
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

  return (
    <nav aria-label="Sections" className="flex min-w-0 items-center gap-1">
      {SECTIONS.map((s) => {
        const SectionIcon: IconGlyph = s.icon
        const active = current === s.id
        const target = landingOf(s.id, gates)
        return (
          <a
            key={s.id}
            href={hrefFor(target)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
              e.preventDefault()
              onNavigate(target)
            }}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center gap-2 rounded-pill px-4 font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-sec-fill text-sec-on-fill' : 'text-fg-1 hover:bg-ink-2'
            }`}
          >
            <Icon as={SectionIcon} size="md" active={active} />
            {s.label}
          </a>
        )
      })}
    </nav>
  )
}
