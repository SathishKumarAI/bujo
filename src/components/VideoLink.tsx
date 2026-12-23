import { Play } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { videoUrl, youtubeSearchUrl } from '../lib/video'
import { cn } from '../lib/cn'

/**
 * Inline "Watch demo" link for any named exercise/drill · opens a pinned clip
 * (`yt`) or a proper-form YouTube search. Mirrors the Home Workout demo link so
 * every exercise list in the app gets a video the same way.
 *
 * **The section color, not red** (sub-screen review, 2026-12-22, fix 5):
 * red means a problem, and a "Watch form" link is not one. `text-sec-text` is
 * the section's link color, solved for the card and the soft ground in every
 * theme by `npm run contrast`, so it needs none of the per-theme correction
 * the red did (`onRaised('red')` once fixed a 4.14:1 vscode failure here).
 * 44px tall (`min-h-11`): it was a 19px word.
 */
export function VideoLink({
  name,
  yt,
  label = 'Watch demo',
  size = 'sm',
  quiet = false,
  query,
  className,
}: {
  name: string
  yt?: string
  /**
   * The whole search, for a thing that is not a lift (`drillQuery`,
   * `principleQuery` in `lib/video.ts`). Without it the link asks for proper
   * form, and reaches for the lift catalogue first.
   */
  query?: string
  label?: string
  /** Was a px number (11 by default, 13 at one call site). Icons come from the
   *  three-step scale now, so the prop takes a step instead — a caller cannot
   *  invent a fourteenth icon size any more. */
  size?: 'sm' | 'md' | 'lg'
  /**
   * Recede to the quiet neutral (`fg-2`) instead of the section color, for a
   * list where the link is one affordance among many.
   */
  quiet?: boolean
  className?: string
}) {
  return (
    <a
      href={query && !yt ? youtubeSearchUrl(query) : videoUrl(name, yt)}
      target="_blank"
      rel="noreferrer"
      // Named after the exercise, always — and this is not belt-and-braces.
      // `ProgramTracker` passes `label=""` for a compact icon-only link, which
      // left a bare anchor with no accessible name at all (axe `link-name`,
      // serious). It was invisible to the gate for months because it sits
      // inside a fold that was collapsed by default.
      //
      // Naming it after the exercise rather than "Watch demo" also fixes the
      // quieter problem: a screen reader listing twenty links all called "Watch
      // demo" cannot be used to pick one.
      //
      // And the name STARTS with the painted label (`Watch how: Leg press`):
      // axe's `label-content-name-mismatch` needs the visible words inside
      // the name, and "Watch demo" is not inside "Watch a form demo for …".
      aria-label={label ? `${label}: ${name}` : query ? `Watch a video: ${name}` : `Watch a form demo for ${name}`}
      // The section color, not red: red means a problem (sub-screen review,
      // fix 5). 44px tall, so the link is a target and not only a word.
      className={cn('inline-flex min-h-11 items-center gap-1 text-label hover:underline', quiet ? 'text-fg-2' : 'text-sec-text', className)}
      onClick={(e) => e.stopPropagation()}
    >
      <Icon as={Play} size={size} /> {label}
    </a>
  )
}
