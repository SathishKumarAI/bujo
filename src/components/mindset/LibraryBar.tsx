import { categoryIcon } from './categoryIcon'
import { MagnifyingGlass } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { MINDSET_CATEGORIES } from '../../lib/mindset'

/**
 * The library's utility bar: search, category filters, and how much is showing.
 *
 * Pinned directly under the app header. `top` is `--header-h` — the height the
 * shell *measures* and republishes on resize (`shell/useHeaderHeight`), never a
 * literal. The handoff records a hard-coded value leaving a 6px slit that
 * content scrolled through, and this app's header is worse than that one: it
 * wraps at narrow widths and grows by the notch on a phone.
 *
 * **The filter row wraps; it never scrolls sideways** (sub-screen review). It
 * scrolled once, to keep a pinned bar short, and at 390px that left a 10px
 * scrollport for eight filters. Now the search and the count share the first
 * line and the filters wrap under it at full width. Wrapped, the bar is too
 * tall to pin on a phone, so it is sticky from `sm` up only.
 */
export function LibraryBar({
  query,
  onQuery,
  filter,
  onFilter,
  shown,
  total,
}: {
  query: string
  onQuery: (q: string) => void
  /** `'All'` or one of `MINDSET_CATEGORIES`. */
  filter: string
  onFilter: (f: string) => void
  shown: number
  total: number
}) {
  return (
    <div className="z-20 flex flex-wrap items-center gap-x-4 gap-y-2 bg-ink-0 py-2 sm:sticky sm:top-[var(--header-h)]">
      {/* A boxed 48px field (round two: fields are 12px-radius boxes with a
          3:1 border), the icon inside it. */}
      <label htmlFor="mindset-search" className="field-label basis-full">Search principles</label>
      <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-control border border-line-strong px-3 sm:max-w-56">
        <Icon as={MagnifyingGlass} size="sm" className="shrink-0 text-fg-3" />
        {/* Placeholder is "Search", not "Search principles": the box was 128px
            below `sm` and the longer string clipped mid-word there. The
            accessible name is unaffected and still says what is searched. */}
        <input
          id="mindset-search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search"
          aria-label="Search principles"
          className="h-full w-full min-w-0 border-0 bg-transparent text-body text-fg-1 placeholder:text-fg-2 focus-visible:outline-none"
        />
      </div>

      <span className="ml-auto hidden flex-none text-label text-fg-2 sm:inline">
        {shown} of {total} shown
      </span>

      <div className="flex basis-full flex-wrap items-center gap-2">
        {['All', ...MINDSET_CATEGORIES].map((c) => {
          const active = filter === c
          return (
            <button
              key={c}
              onClick={() => onFilter(c)}
              aria-pressed={active}
              /* Round chips, 44px, filled when selected (round two). */
              className={`min-h-11 flex-none rounded-pill border px-4 text-body ${
                active ? 'border-transparent bg-sec-sel text-sec-on-sel' : 'border-line-strong text-fg-1 hover:bg-ink-2'
              }`}
            >
              {c === 'All'
                ? c
                : <span className="inline-flex items-center gap-2"><Icon as={categoryIcon(c)} size="sm" className="shrink-0" />{c}</span>}
            </button>
          )
        })}
      </div>

    </div>
  )
}
