import type { Icon as IconGlyph } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { onRaised } from '../../lib/colors'

/**
 * NUMBER TILES for an Insights card: "At a glance", Personal records, Your
 * year so far (sub-screen review, rule 1: three to five tiles that answer the
 * page's question).
 *
 * Owns: the tile anatomy (icon, value, label, one detail line) and how many
 * sit in a row. Does NOT own what the numbers are; each card passes them in.
 *
 * A `care` detail is amber AND says so in words ("Down 3 points"), so colour
 * is never the only sign. A list, so a screen reader hears the count.
 */
export interface GlanceTile {
  key: string
  icon: IconGlyph
  value: string
  label: string
  detail?: string
  care?: boolean
}

/* Full class strings, so Tailwind emits them; a computed `grid-cols-${n}` emits nothing. */
const ROW: Record<number, string> = {
  1: '@min-[52rem]/page:grid-cols-1',
  2: '@min-[52rem]/page:grid-cols-2',
  3: '@min-[52rem]/page:grid-cols-3',
  4: '@min-[52rem]/page:grid-cols-4',
  5: '@min-[52rem]/page:grid-cols-5',
}

export function GlanceTiles({ tiles, label, row = false }: {
  tiles: GlanceTile[]
  label: string
  /** One row across a wide card from a 52rem page; else two columns. */
  row?: boolean
}) {
  return (
    <ul aria-label={label} className={`grid grid-cols-2 gap-3 ${row ? ROW[Math.min(5, tiles.length)] : ''}`}>
      {tiles.map((t) => (
        <li key={t.key} className="flex min-w-0 items-center gap-3 rounded-card bg-ink-2 p-4 max-sm:flex-col max-sm:items-start max-sm:gap-2">
          <Icon as={t.icon} size="md" className="shrink-0 text-fg-1" />
          <div className="min-w-0">
            <p className="num text-title leading-tight font-semibold text-fg-1">{t.value}</p>
            <p className="text-body leading-snug font-medium text-fg-1">{t.label}</p>
            {t.detail && (
              <p className="text-label text-fg-2" style={t.care ? { color: onRaised('peach') } : undefined}>{t.detail}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
