import { PageHeaderSlot } from '../shell/PageHeaderSlot'
import { Button } from '../ui/button'
import { youtubeSearchUrl, principleQuery } from '../../lib/video'
import type { MindsetPrinciple } from '../../lib/mindset'

/**
 * Today's principle, said once, in the colored page header (round two,
 * "Mind: Mindset"): the category, the principle, one sentence on how to use
 * it, Mark practiced and a link to a talk.
 *
 * Owns the header's content only; `PageHeaderSlot` owns where it draws (the
 * desktop header, or inline on a phone and in tests). Which principle leads
 * (the first focus row) is the view's decision.
 *
 * Replaces three drawings of the same idea: the once-a-day pop-up
 * (`PrincipleSpotlight`), the large statement band (`LeadingPrinciple`) and
 * the first focus slot's own Mark practised.
 */
export function PrincipleHeader({
  principle,
  practisedToday,
  onPractise,
  onChoose,
}: {
  principle: MindsetPrinciple | undefined
  practisedToday: boolean
  onPractise: () => void
  /** Opens the library, for the empty state. */
  onChoose: () => void
}) {
  if (!principle) {
    return (
      <PageHeaderSlot
        status="Pick a principle to practice. The first one you add leads here."
        action={<Button variant="primary" size="lg" onClick={onChoose}>Choose a principle</Button>}
      />
    )
  }
  return (
    <PageHeaderSlot
      status={
        <>
          <span className="block font-medium">Today's principle: {principle.category}</span>
          <span className="mt-1 block text-title leading-tight font-bold text-balance">{principle.title}</span>
          <span className="mt-1 block">{principle.why}</span>
        </>
      }
      action={
        <div className="flex flex-wrap gap-2">
          {/* Pressed state in words as well as in aria, so color is not the
              only sign that today is done. */}
          <Button variant="primary" size="lg" aria-pressed={practisedToday} onClick={onPractise}>
            {practisedToday ? 'Practiced today' : 'Mark practiced'}
          </Button>
          <Button variant="secondary" size="lg" asChild>
            <a
              href={youtubeSearchUrl(principleQuery(principle.title))}
              target="_blank"
              rel="noreferrer"
              aria-label={`Watch a talk: ${principle.title}`}
              className="no-underline"
            >
              Watch a talk
            </a>
          </Button>
        </div>
      }
    />
  )
}
