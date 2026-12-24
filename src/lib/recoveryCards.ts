/**
 * WHAT RECOVERY SHOWS, AND WHAT IT USED TO HIDE.
 *
 * Zone 3 was three `CollapsibleSection`s — "Setup", "Deep analytics",
 * "Reference" — and **all three shipped shut**. Measured on `main`:
 * `npm run space -- nofap` said **1.9 shipped against 4.8 open** on desktop
 * and 4.8 against 8.2 on a phone, across 17 cards. Nearly three screens of
 * content existed on the page and was not on the page. `page-census.mjs` put
 * it at `folds 3 · open 0` beside Insights' `folds 0`, which is the number the
 * user's report — "the right-hand side looks like it's not modernised" —
 * translates into.
 *
 * This is the same instrument #270 used on Insights: the group names become
 * navigation, one group renders at a time, and the registry — not the order
 * the JSX happens to be in — decides what is in which group.
 *
 * A group is the **question you arrived with**, not the file a card came from:
 *
 * | Group | The question it answers |
 * |---|---|
 * | `progress` | where the streak stands, and what it has bought me |
 * | `patterns` | when urges hit, and what runs up to a reset |
 * | `plan` | what I committed to, and my if-then responses |
 * | `reference` | the techniques, the ladder ahead, and every reset behind |
 *
 * `plan` and `reference` are the "Setup" and "Reference" folds one-for-one —
 * same panels, same subtitles, reachable in a click instead of hidden behind a
 * caret. That is deliberate: a restructure that also re-sorts the content it
 * moves cannot be diffed. The two analytics groups are where the regrouping
 * happened, and only there.
 *
 * **Deliberately NOT a shared abstraction with `insightsFilter.ts`.** The two
 * registries mirror each other's *shape* and share no code: Insights carries
 * result sorting this page has no use for, its filter is a multi-select `Set`
 * where this rail is single-select, and two call sites is not a reason to
 * invent a third module both must agree with. Mirror, do not extract.
 */
/**
 * `feedback` leads, and it is a SECTION rather than a card in `progress`.
 *
 * The four groups answered "how long", "when does it happen", "what will I do"
 * and "what is this" — and none of them answered the first question anyone
 * actually has, which is *did that count for me or against me*. That is a
 * different question from progress: a streak counts days, this counts
 * decisions, and putting the ledger under "Progress" made the page's answer to
 * its own central question the seventh card in a list about time and money.
 */
export const GROUPS = ['feedback', 'progress', 'patterns', 'plan', 'reference'] as const
export type Group = (typeof GROUPS)[number]

export const GROUP_LABEL: Record<Group, string> = {
  feedback: 'Win or loss',
  progress: 'Progress',
  patterns: 'Patterns',
  plan: 'Plan',
  reference: 'Reference',
}

/**
 * One line per group, shown under its heading in zone 3 — the same words the
 * rail offers, because a page that names six things in a control row and
 * structures itself around nine others is the fault this instrument exists to
 * fix (`docs/design/PAGE-SHAPE.md`).
 *
 * `plan` and `reference` keep the retired folds' own subtitles verbatim.
 */
export const GROUP_BLURB: Record<Group, string> = {
  feedback: 'Did that count for you or against you — and what was different about the ones you lost',
  progress: 'Where the streak stands, and what it has bought you',
  patterns: 'When urges hit, and what runs up to a reset',
  plan: 'Your commitment contract & if-then trigger plans',
  reference: 'Coping techniques, recovery ladder & reset history',
}

/**
 * The group the page opens on.
 *
 * Not "All" — landing on everything is landing on the 4.8-screen page the rail
 * replaces — and not the first row for its own sake. Someone opens Recovery to
 * see where the streak stands; the analytics that explain *why* are one click
 * away, the way Coaching opens on Drills rather than its shot library.
 */
// Opens on `feedback`, because it is the question the page exists to answer.
export const DEFAULT_GROUP: Group = 'feedback'

/**
 * One row per panel in zone 3. `words` is what the filter has to match to keep
 * the panel — the title alone is not enough, because the query someone types
 * is usually the *measure* ("money", "hours", "HALT") rather than the heading
 * somebody chose for it.
 *
 * Kept as data rather than as a prop on each card so the count is countable,
 * and so `views/NoFap.test.tsx` can assert the rendered `data-card` set equals
 * this list in both directions. That test is the whole point: on Insights five
 * habit grids shipped with no card id, so the rail could not filter them, the
 * filter could not find them and no count included them — and nothing failed.
 */
export interface CardMeta {
  id: string
  title: string
  group: Group
  words: string
  /** A chart, heatmap or calendar — not offered on a phone (CLAUDE.md, "a phone logs"). */
  chart?: true
  /**
   * Take the whole row of `CardGrid` instead of one column.
   *
   * A panel that is a *set* of peers rather than one reading — the seven coping
   * techniques — packs across the row and reads badly stacked in a 350px
   * column. Data, not a class on the JSX, for the same reason the groups are:
   * the renderer in `views/NoFap.tsx` stays a map over this list, and nothing
   * about how a panel is laid out depends on where its element happens to sit.
   */
  wide?: boolean
  /**
   * The sub-section this card belongs to, for a group too big to read at once.
   *
   * Only `patterns` uses one: nine cards measured **4,063px / 4.51 desktop
   * screens and 6.37 on a phone**, which is the "a rail fixes a page once and
   * one row re-grows beside it" case. §16 puts the threshold at about five.
   *
   * **It lives HERE, in the registry, and that is the whole safety of it.**
   * The chips are derived from this field and the cards render behind it, so a
   * chip that selects nothing and a card no chip can reach are both
   * unrepresentable. The alternative — a chip list written beside the render
   * conditions — is the hand-written list resolved against another source that
   * this repo has been bitten by four times (`BottomNav`'s `PRIMARY`,
   * `view-ids.mjs`, the a11y `VIEWS`, `demoFoodLog`'s food names).
   */
  facet?: Facet
}

/**
 * The sub-sections of `patterns`, in reading order.
 *
 * Split by WHEN YOU ASK, which is the same rule the rail itself follows:
 *
 * | facet | the question |
 * |---|---|
 * | `when` | at what hour, on what weekday, how many times |
 * | `urges` | how often they come, how hard they hit, and for what |
 * | `what` | what runs up to a reset, and how each thing is doing |
 */
export const FACETS = ['when', 'urges', 'what'] as const
export type Facet = (typeof FACETS)[number]

export const FACET_LABEL: Record<Facet, string> = {
  when: 'When',
  urges: 'The urges',
  what: 'What sets it off',
}

export const CARDS: CardMeta[] = [
  // FIRST in the group, deliberately. It is the card that answers "was that a
  // win or a loss", which is the question every other card on this page assumes
  // you have already answered for yourself.
  /* THE URGE RECORD, in the first row with the ledger it explains (§29). It
     was inside the act column, under the form that writes it. */
  { id: 'urgehistory', title: 'Urges you logged', group: 'feedback', words: 'urge history log what helped halt technique tally resisted gave in edit delete when' },
  { id: 'feedback', title: 'Win or loss, per thing', group: 'feedback', wide: true, words: 'feedback positive negative resisted followed slipped net ratio verdict porn nicotine alcohol doomscrolling loneliness stress what to try next' },
  { id: 'streakvsbest', title: 'Streak vs best', group: 'progress', words: 'streak best record pace comeback days clean ahead behind' },
  { id: 'selfefficacy', title: 'Self-efficacy', group: 'progress', words: 'conversion resisted rate urges won confidence percent' },
  { id: 'streakssaved', title: 'Streaks saved', group: 'progress', words: 'saved streaks resisted rescue near miss' },
  { id: 'timereclaimed', title: 'Time reclaimed', group: 'progress', words: 'time hours reclaimed days back given hours per day' },
  { id: 'moneysaved', title: 'Money saved', group: 'progress', words: 'money cost per day saved currency spend' },
  { id: 'calmstretch', title: 'Calm stretch', group: 'progress', words: 'calm quiet stretch days since last urge craving' },
  // `wide`: it holds one panel per tracked thing, side by side, and two of
  // those in a 350px column is two stacked rows again.
  { id: 'addictions', title: 'Per-addiction streaks', group: 'progress', wide: true, words: 'addiction separate streak sugar smoking scrolling doomscrolling porn nicotine best resets cost add remove each own' },

  /* The paired "urges logged vs resets" sparkline is NOT here. It is zone 3's
     signature visual and sits above the rail, on screen whichever group is
     selected — `docs/design/PAGE-SHAPE.md`: "Summary, the signature visual, then the
     list". A registry row for it would put the page's one always-visible chart
     inside a group you have to pick. */
  { id: 'urgetrend', title: 'Urge trend', group: 'patterns', chart: true, words: 'urge frequency trend per week rising falling bars' , facet: 'urges' },
  { id: 'intensity', title: 'Urge intensity', group: 'patterns', chart: true, words: 'intensity strength 1 5 rated average distribution' , facet: 'urges' },
  { id: 'cleanrollup', title: 'Clean rollup', group: 'patterns', words: 'clean weeks rollup perfect window run' , facet: 'when' },
  { id: 'riskhours', title: 'High-risk hours', group: 'patterns', chart: true, words: 'hour time of day heatmap peak late night risk when' , facet: 'when' },
  { id: 'riskdays', title: 'Riskiest days', group: 'patterns', chart: true, words: 'weekday day of week relapse reset pattern saturday risk' , facet: 'when' },
  /* One id for the whole set, the way Insights registers `habitgrids`: there
     is one card per counted streak and the number of them is the user's data,
     not the registry's. A per-streak id would make the registry disagree with
     the page the moment somebody adds an addiction. */
  { id: 'lapsecounts', title: 'How many, by weekday', group: 'patterns', chart: true, words: 'how many count quantity weekday average lapse times per day' , facet: 'when' },
  /* Per-addiction "how much · on what days · at what times", one card per
     tracked addiction under one id — the same shape as `lapsecounts` above and
     for the same reason: how many addictions there are is the user's data, not
     the registry's.

     **`wide` is the CHEAPER option here, and only a measurement says so.** The
     intuition is the other way round — a full row must cost more than a column —
     and it is wrong because the renderer wraps a whole panel in ONE
     `data-card` div, so N cards under one id share one grid cell whatever its
     width. Measured on `?demo=1` at 1440, patterns group:

     | | panel height | group |
     |---|---|---|
     | un-wide, one 351px cell | two cards stacked, each 658/702px = **1380px** | 2.5 → 4.0 screens |
     | `wide`, one 723px cell | the card's `@md` fires, each 474px = **968px** | 2.5 → 3.6 screens |

     Giving the card 723px lets its own container query put the 12-week calendar
     beside the 24-hour clock at 351px each, and that horizontal pairing is what
     buys the 412px back. A phone is unaffected: one column either way, and the
     card is legible there (24px calendar cells, `document.body.scrollWidth` 390,
     no overflow). */
  { id: 'addictionbreakdown', title: 'Each addiction, on its own', group: 'patterns', chart: true, words: 'per addiction how much on what days at what times calendar hours clock smoking sugar scrolling nicotine breakdown separate', wide: true , facet: 'what' },
  { id: 'triggers', title: 'Trigger patterns', group: 'patterns', words: 'trigger reason cause pattern top gap between resets' , facet: 'what' },
  { id: 'urgemix', title: 'Urges by addiction', group: 'patterns', chart: true, words: 'urges by type addiction mix what you resist most bar' , facet: 'urges' },

  { id: 'commitment', title: 'My commitment', group: 'plan', words: 'commitment contract quit date reason why promise' },
  { id: 'triggerplans', title: 'Trigger plans', group: 'plan', words: 'trigger plan if then coping response when i will' },

  /*
    THE COPING CHAPTER AND ITS TOOLS, first in `reference`.

    Asked for as "exercises, meditation, breathing … is it okay to break the
    cycle and continue again … what is the consequence of going back". They go
    here rather than in `plan` because `plan` is what YOU wrote down and this
    is what is known — and first in the group because somebody who opens
    Reference mid-urge should land on something they can do, not on a ladder of
    milestones.
  */
  { id: 'coping', title: 'How to get through it', group: 'reference', words: 'how cope technique urge surf breathe breathing meditation exercise move halt craving evidence research marlatt stanford what to do right now' },
  { id: 'breathing', title: 'Breathe with it', group: 'reference', words: 'breathe breathing cyclic sigh physiological sigh calm timer meditation exhale stanford five minutes' },
  { id: 'lapse', title: 'Starting again', group: 'reference', words: 'lapse relapse slip okay start again shame guilt abstinence violation effect forgive continue after a reset' },
  { id: 'resetcost', title: 'What a reset costs today', group: 'reference', words: 'cost consequence reset relapse lose days milestone keep total clean what happens if' },
  { id: 'techniques', title: 'Beat the urge', group: 'reference', words: 'technique surf delay halt play forward remove cue reach out coping', wide: true },
  { id: 'ladder', title: 'Recovery ladder', group: 'reference', words: 'ladder milestone benefit days clears next 7 14 30 90' },
  { id: 'resets', title: 'Reset history', group: 'reference', words: 'reset history relapse log reason reflection past' },
]

/**
 * Which panels survive the current rail row and filter query.
 *
 * `active` is one group or `null` for All — the rail is single-select, so this
 * takes a `Group | null` rather than Insights' `Set`. Every whitespace-separated
 * term has to hit something (AND, not OR): "urge hour" should not return every
 * panel that mentions an urge.
 */
export function visibleCards(active: Group | null, query: string): Set<string> {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const keep = new Set<string>()
  for (const c of CARDS) {
    if (active && c.group !== active) continue
    const hay = `${c.title} ${c.words}`.toLowerCase()
    if (terms.every((t) => hay.includes(t))) keep.add(c.id)
  }
  return keep
}
