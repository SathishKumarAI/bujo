import { Barbell, BookOpen, CalendarCheck, Camera, CheckCircle, Flame, Hourglass, type Icon as IconGlyph, Lock, Medal, NotePencil, Shield, Smiley, Timer, Trophy } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { Card } from './ui'
import { cat } from '../lib/colors'
import { ACHIEVEMENTS, earnedAchievements } from '../lib/achievements'

// One icon per achievement, in place of the emoji each used to carry (sub-screen
// review: no emoji in the interface). Keyed by id; a new achievement needs a row.
const ICON: Record<string, IconGlyph> = {
  'first-entry': NotePencil, 'entries-100': BookOpen, 'streak-7': Flame, 'streak-30': CalendarCheck,
  'habits-5': CheckCircle, 'mood-30': Smiley, 'first-workout': Barbell, 'workouts-50': Trophy,
  'home-10': Timer, 'first-pr': Medal, 'first-fast': Hourglass, 'fast-16': Timer,
  'photos-2': Camera, 'clean-7': Shield,
}

/**
 * Achievement badges (HarambeFit-inspired). Earned badges light up in their
 * colour; locked ones are dimmed with a padlock. Everything is derived from
 * existing journal data · no new state.
 *
 * Locked and earned must differ in the *text*, not only the tint. The padlock
 * was already drawn, but as a bare `<svg>` with no accessible name, so the two
 * states were `opacity-50` and a colour and nothing else — announced
 * identically, and unreadable to anyone who cannot see the dimming. The glyph
 * cell now carries `role="img"` and says which it is.
 */
export function AchievementsCard({ className }: { className?: string } = {}) {
  const { data } = useJournal()
  const earned = new Set(earnedAchievements(data).map((a) => a.id))
  return (
    <Card icon={Trophy} band className={className} title="Achievements" subtitle={`${earned.size} of ${ACHIEVEMENTS.length} unlocked`}>
      {/* Two columns, never three. At three the tile is ~120px inside this
          card's column, and `truncate` turned every badge into "First w…",
          "Centur…", "Unbro…" — a wall of ellipses that names none of them.
          A badge you cannot read is not a reward.

          The label wraps instead of truncating (they are two or three words),
          and the description is clamped to two lines rather than one, so the
          tile grows a little instead of hiding what it is for. */}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {ACHIEVEMENTS.map((a) => {
          const got = earned.has(a.id)
          return (
            <li
              key={a.id}
              /* NO OPACITY on a locked tile. `opacity-50` composited its text
                 to 1.82-2.94:1 on a phone, at every theme — hidden for months
                 because the book cover's gradient left axe unable to compute a
                 ground, so it reported "incomplete", not "fail". Dropping that
                 frame on phones (COD-454) made it measurable. Locked now reads
                 as a padlock, a dashed edge and `fg-2` text: quieter by token,
                 still legible. */
              className={`flex items-start gap-2 rounded-card border p-2.5 transition-colors ${got ? '' : 'border-dashed'}`}
              style={{ borderColor: got ? cat(a.color) : cat('surface0'), background: got ? cat(a.color) + '14' : 'transparent' }}
            >
              <span
                role="img"
                aria-label={got ? 'Unlocked' : 'Locked'}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-heading"
                style={{ background: got ? cat(a.color) + '22' : cat('surface0') }}
              >
                {got ? <Icon as={ICON[a.id] ?? Trophy} size="md" /> : <Icon as={Lock} size="sm" className="text-fg-2" />}
              </span>
              <div className="min-w-0">
                <p className="text-body leading-snug font-medium" style={{ color: got ? cat('text') : cat('subtext0') }}>{a.label}</p>
                {/* `label` is a name and stays tight; `desc` is a sentence. It was
                    `text-micro` — 10px, the step tokens.css reserves for data
                    chrome and says explicitly is "never for prose" — five steps
                    under the label above it. */}
                <p className="line-clamp-2 text-label text-fg-2">{a.desc}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
