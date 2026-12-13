import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { TimelineFrame } from './timeline'
import type { TimelineGroup } from '../../lib/timeline'

/**
 * The scroll-driven fill of `ui/timeline.tsx`. The line grows from the top
 * of the list as the list comes up the window: fully drawn once the last
 * group has passed the middle of the screen. Window scroll, because `<main>`
 * grows rather than scrolls (see `AppShell`). Reduced motion draws it full.
 */
export default function TimelineImpl({ groups, label }: { groups: TimelineGroup[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 50%'] })
  const height = useTransform(scrollYProgress, [0, 1], ['0%', '100%'])
  return (
    <div ref={ref}>
      <TimelineFrame
        groups={groups}
        label={label}
        line={
          <motion.div
            style={{ height: reduced ? '100%' : height }}
            // Brand at the top fading out, so the line reads as the part you
            // have read rather than a second border. Tokens only.
            className="w-full rounded-pill bg-gradient-to-b from-brand via-brand to-transparent"
          />
        }
      />
    </div>
  )
}
