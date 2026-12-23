import { Barbell, BookOpen, CalendarCheck, Camera, CheckCircle, Flame, Hourglass, type Icon as IconGlyph, Lock, Medal, NotePencil, Shield, Smiley, Timer, Trophy } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../store'
import { Card } from './ui'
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
 * Achievement badges (HarambeFit-inspired). Earned badges sit on the soft
 * section fill; locked ones are plain, with a padlock and the word Locked.
 * Everything is derived from existing journal data · no new state.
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
                 as a padlock, the word Locked and `fg-2` text: quieter by token,
                 still legible. */
              /* ONE tile style (sub-screen review, Records): unlocked is the
                 soft section fill, locked is plain with a padlock and the word
                 Locked. The per-badge colour borders (five hues on one card)
                 are gone; the icon still says which badge it is. */
              className={`flex items-start gap-3 rounded-card p-3 ${got ? 'bg-sec-soft' : 'border border-line'}`}
            >
              <span
                role="img"
                aria-label={got ? 'Unlocked' : 'Locked'}
                className={`grid size-9 shrink-0 place-items-center rounded-control ${got ? 'bg-card text-sec-text' : 'bg-ink-2 text-fg-2'}`}
              >
                <Icon as={got ? ICON[a.id] ?? Trophy : Lock} size="md" />
              </span>
              <div className="min-w-0">
                <p className="text-body leading-snug font-medium text-fg-1">{a.label}</p>
                {/* The word, beside the padlock; `aria-hidden` because the glyph's name says it. */}
                {!got && <p aria-hidden="true" className="text-label font-semibold text-fg-2">Locked</p>}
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
