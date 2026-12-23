import { ArrowsOut, CaretDown, Info, X } from '@/components/icons'
import type { Icon as IconGlyph } from '@/components/icons'
import { Icon as AppIcon } from '@/components/Icon'
import { isValidElement, useContext, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cat, onAccent, onRaised, readableOn, washStyle } from '../lib/colors'
import { cn } from '../lib/cn'
import { useFocusTrap } from '../lib/useFocusTrap'
import { Button as SButton } from './ui/button'
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'
import { FlatCards } from './ui/flatCards'
import { plain } from '../lib/plain'

// ── Small Tailwind-styled primitives (Catppuccin tokens) ─────────────────────

/**
 * CARD · the single source of truth for card chrome across the whole app.
 * Every <Card> (and <ChartCard>) reads its classes from here, so changing a
 * card's look or the enlarge-modal sizing in ONE place restyles every card
 * everywhere. Tweak these tokens instead of editing individual views.
 */
// eslint-disable-next-line react-refresh/only-export-components -- shared design tokens co-located with Card by design
export const CARD = {
  /**
   * The card container (radius, background, elevation, padding, hover group).
   *
   * No `border` on the dark themes any more: the card is a rung above the page
   * (`bg-card`, lifted in `index.css`) and `.card-3d` gives it an offset shadow
   * plus a hairline of light along its top edge. A 1px grey line on top of that
   * is a fourth boundary doing the job three already do, and it is what made a
   * card and a table cell the same object. The two LIGHT themes still add the
   * hairline — `:root[data-theme='latte'] .card-3d` — because near-white on
   * white needs it.
   */
  // Padding up one step at every size (4/5/6 → 5/6/7). Reported as the cards
  // being too small; the column thresholds in `CardGrid` widen the box and
  // this is the other half — a wider card with the old inset reads as a
  // wider box of the same content rather than a bigger card.
  container:
    'card-3d group/card min-w-0 rounded-card bg-card p-5 sm:p-6 lg:p-7 border border-transparent transition-colors hover:border-line-strong',
  /**
   * The band container — the same card, unboxed.
   *
   * No fill and no horizontal padding, so its content aligns with every other
   * band on the page; a single hairline rule closes the section. Opt-in per
   * call site (`<Card band>`), and still the right shape for a page whose
   * sections are a vertical sequence rather than a set of objects — Stats and
   * the page-contract views read better as bands than as a grid of boxes.
   *
   * The rule was 2px under the Modernist pass, where a heavy rule was the only
   * thing doing the separating. With `container` carrying real elevation, 2px
   * is a slab, and the two variants stop looking like the same component.
   *
   * A band is not a different component: same header, same collapse, same
   * enlarge, same accessible names. Only the chrome changes, which is the whole
   * point of `CARD` being one object.
   */
  /* The hover is the RULE, not a shadow. `card-3d` lifts a boxed card toward
     the cursor; a band has no box to lift and no elevation to add, so the
     honest affordance is the one mark it owns — its closing hairline goes to
     `line-strong` under the pointer. Anything else (a wash, a shadow, a
     border on all four sides) re-boxes the card the band variant exists to
     un-box. Pair it with the header's existing `group-hover/card` reveals. */
  // THE VARIANT THAT ACTUALLY RENDERS: 196 of the app’s 248 `<Card>`s are
  // `band`, so the boxed `container` padding above reaches barely a fifth of
  // them. Measured after bumping only `container` and finding `.card-3d`
  // returned ZERO elements on Insights, Pickleball, Gym and Monthly — the
  // pages the report was about. A band has no box, so its size IS its
  // vertical rhythm: 5/6 → 6/7.
  // THE HOVER SURFACE IS WHY THERE IS PADDING AND A NEGATIVE MARGIN HERE.
  //
  // A band has no box — it is a bottom rule and nothing else — so asking for
  // “rounded cards that highlight on hover” could not be answered by a radius:
  // 196 of this app's 248 cards are bands, and there was no shape to round.
  // Turning them all into boxes would have added four-sided padding to every
  // one and thrown away the document rhythm the bands exist for.
  //
  // So the shape appears ON HOVER instead. `-mx-3 px-3` bleeds the fill three
  // pixels past the text on each side so the highlight frames the content
  // rather than hugging it, and `rounded-card` gives that fill the same
  // corner as a real card — the band reads as one when you point at it and
  // stays a rule when you do not. Zero layout shift: the negative margin
  // cancels the padding at rest.
  //
  // `py-4` on every width. The desktop had 24/28px (`py-6 sm:py-7`) and the
  // phone overrode it to 16 in `styles/phone.css`; measured on Today at 1440
  // the extra 8-12px per band was the single biggest reason the page read as
  // a journal spread rather than a tool, and 16 keeps the rule visible.
  //
  // SINCE THE SUB-SCREEN REVIEW (2026-12-22) A BAND IS THE PANEL CARD. The
  // bands were what opened sections were made of (Strength's analytics,
  // Recovery and Insights panels), and on the gray page a hairline rule under
  // each one read as the old design under the new one. The review's one panel
  // card: white, 20px corners, 24px padding, no rules. Inside another card a
  // band draws no box of its own (`styles/layout.css`, "no card in a card"),
  // so a page that nests them keeps one box.
  band:
    'card-band group/card min-w-0 rounded-card bg-card p-5 sm:p-6',
  /** Enlarge-modal backdrop + panel (with entrance motion). */
  modalBackdrop: 'modal-backdrop-in fixed inset-0 z-50 grid place-items-center bg-crust/70 p-4 backdrop-blur-sm',
  modalPanel: 'modal-panel-in relative max-h-[92vh] w-full max-w-6xl overflow-auto rounded-card border border-line bg-popover p-6 shadow-float',
  /** Force chart plot areas (role="img") tall in the enlarge modal. */
  modalChartHeight: '[&_[role=img]]:!h-[64vh]',
  /**
   * The ⓘ / ⛶ / chevron in a card header. All three were bare icons — 14, 15
   * and 18px — so their hit targets were the glyphs themselves, under the
   * WCAG 2.5.8 24px floor. The icon size is unchanged; the box around it does
   * the work. Since round two the box is the brief's 44px floor: `-my-2.5`
   * gives back 20px so the header is no taller than the 24px box made it,
   * and `-mx-1` lets two neighbours at `gap-2` meet edge to edge, not overlap.
   */
  headerButton: 'grid size-11 shrink-0 -mx-1 -my-2.5 place-items-center rounded-control text-fg-2 hover:bg-ink-2 hover:text-fg-1',
} as const

/**
 * The readable text inside a ReactNode, for naming a control after it.
 *
 * Card titles are `ReactNode` because many carry an icon beside the words
 * (an icon element beside the words, e.g. a flame before "75 Hard"). A plain `typeof === 'string'` check
 * missed all of those, which left twenty ⓘ buttons — seven of them on Coaching
 * alone — still called "What is this?". Walks children, keeps strings and
 * numbers, ignores the rest.
 */
function nodeText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join(' ')
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children)
  return ''
}

export function Card({
  title,
  subtitle,
  right,
  children,
  className = '',
  onClick,
  collapsible: collapsibleProp = false,
  defaultCollapsed = false,
  open: openProp,
  onOpenChange,
  defer = false,
  enlargeable = false,
  help,
  hideInfo: hideInfoProp = false,
  band = false,
  icon,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
  onClick?: () => void
  /** Add a header chevron that collapses the body (reusable compacting pattern). */
  collapsible?: boolean
  defaultCollapsed?: boolean
  /** Drive the fold from the parent — for cards whose header content depends on
   *  whether they are open (PenaltyCard swaps its subtitle). Pair with
   *  `onOpenChange`; omit both to let the card own the state. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** On phones, sink this card to the bottom of its column (charts below content). */
  defer?: boolean
  /** Show a ⛶ button that opens the card content in a large modal. */
  enlargeable?: boolean
  /** Explainer shown in the header ⓘ popover. Falls back to `subtitle`. */
  help?: ReactNode
  /** Suppress the ⓘ popover. Required by the page contract. */
  hideInfo?: boolean
  /** Render as a Modernist band — flat, ruled, flush-left. See `CARD.band`. */
  band?: boolean
  /** An icon in a 36px soft square in the section color, before the title
   *  (sub-screen review, "Icons": every card title gets one). Opt-in. */
  icon?: IconGlyph
}) {
  // Under `FlatCards` (a phone page's cards) nothing opens in place: the body
  // is always drawn, and the subtitle is a line rather than an ⓘ popover.
  const flat = useContext(FlatCards)
  const collapsible = collapsibleProp && !flat
  const hideInfo = hideInfoProp || flat
  const [openState, setOpenState] = useState(!defaultCollapsed || flat)
  const open = openProp ?? openState
  const toggle = () => {
    if (openProp === undefined) setOpenState((o) => !o)
    onOpenChange?.(!open)
  }
  const [large, setLarge] = useState(false)
  // The enlarge modal is hand-rolled (not Radix), so it owns its own focus
  // containment: trap Tab inside it, hand focus back to the ⛶ button on close.
  const modalTrap = useFocusTrap<HTMLDivElement>(large)
  // Enlarge affordance: any titled, non-clickable card (charts, calendars…).
  const showEnlarge = enlargeable && !!title && !onClick
  // Every titled card gets an always-visible ⓘ that explains what it is
  // (self-documenting UI). Uses `help` if given, else the subtitle text.
  //
  // `hideInfo` opts out. The page contract bans help icons outright — a label
  // that needs a "?" gets rewritten instead — and on desktop the popover is
  // redundant anyway, because it repeats the subtitle rendered right below it.
  // Scoped to an opt-out rather than removed globally: 42 cards outside the
  // Body cluster still rely on this, and retiring it app-wide is a decision
  // about the whole app, not about one cluster.
  // A band draws the ⓘ **on phones only** (COD-238). The redesign's rule — a
  // label needing a "?" gets rewritten instead, and on a flat page the popover
  // trigger is the only thing left that looks like card chrome — is a rule
  // about DESKTOP chrome, and it used to be enforced at every width.
  //
  // Combined with the subtitle being `hidden … sm:block`, that produced a
  // defect out of two individually-correct decisions: the responsive rule
  // depends on the ⓘ as its escape hatch ("keep the ⓘ on phones, where it is
  // the only way to read the subtitle", below), and the contract closed it. So
  // on a band, at 390px, the sentence explaining what the card is rendered
  // nowhere and was reachable from nowhere — measured at **81 subtitles across
  // 19 views** before this change. Neither rendering gate could see it: a
  // `display:none` element is legitimately absent from the accessibility tree,
  // and `clipped-text` asks whether an element shows less than it holds, not
  // whether it shows nothing. `scripts/subtitle-reach.mjs` is the gate for it.
  //
  // The band exclusion now lives in the className below, as `sm:hidden`, so
  // the contract still holds everywhere it was aimed.
  const info = hideInfo ? null : (help ?? subtitle)
  // …but when the fallback is what fired, the popover says exactly what the
  // line below the title already says, so it is only worth a button where that
  // line is not drawn. The subtitle is `hidden … sm:block` (see below), which
  // makes the answer precise rather than a judgement call: keep the ⓘ on
  // phones, where it is the only way to read the subtitle, and drop it from
  // `sm` up, where it is a button that repeats the sentence beneath it.
  //
  // Counted on Insights at 1440px: seventeen ⓘ in one column of cards, none of
  // which told you anything the card had not already said. An audit grepping
  // `help=` reported that page clean, because not one of them was passed a
  // `help` — this line generated all seventeen.
  //
  // `band` joins it for the reason above: a band's ⓘ exists only to reach a
  // subtitle the phone cannot render, so it has no business on a width where
  // that subtitle is drawn. Expressed in CSS rather than JS on purpose — the
  // breakpoint that hides the subtitle is CSS, and a JS `matchMedia` copy of it
  // is a second source of truth for one number.
  const infoOnlyRepeatsSubtitle = help === undefined && !!subtitle
  // The whole header folds the card, not just the caret. The caret stays a real
  // <button> — it is the accessible control and carries aria-expanded — and the
  // header row is a pointer convenience layered on top, so anything interactive
  // sitting in `right` has to keep its clicks out of it. Skipped when the card
  // already owns a click (`onClick`), where two meanings for one click is worse
  // than a small target.
  const headerToggles = collapsible && !onClick
  const stopBubble = headerToggles ? (e: MouseEvent) => e.stopPropagation() : undefined
  // Name the header controls after their card. All of these used to be called
  // "What is this?" / "Collapse" / "Enlarge", so Today alone handed a screen
  // reader 34 identically-named buttons and its control list was useless for
  // navigating. Titles are ReactNode (often icon + words), hence `nodeText`.
  const titleText = nodeText(title).replace(/\s+/g, ' ').trim()
  const infoLabel = titleText ? `What is ${titleText}?` : 'What is this?'
  return (
    <section
      onClick={onClick}
      className={cn(band ? CARD.band : CARD.container, defer && 'order-last xl:order-none', className)}
    >
      {(title || right || collapsible) && (
        <header
          onClick={headerToggles ? toggle : undefined}
          className={cn(
            // `flex-wrap` + a real basis on the title column, because the right
            // cluster is `shrink-0`: with a nowrap header the title column is
            // the only thing that can give, so a wide cluster (Mood views ships
            // six controls) squeezed it to nothing and `truncate` rendered the
            // card title as the single character "M…". Below ~12rem the cluster
            // drops to its own line instead, and the title keeps its width.
            'flex flex-wrap items-start justify-between gap-x-3 gap-y-2',
            collapsible && !open ? '' : 'mb-3 sm:mb-4',
            headerToggles && 'cursor-pointer select-none',
          )}
        >
          <div className="min-w-0 grow basis-48">
            {/*
              THE SUBTITLE SITS ON THE TITLE'S LINE when there is room for it.

              It was a `<p>` under the title, so every titled card spent two
              lines on its header whether or not the two together filled one —
              `Starting From Zero — Pull-up Program` over
              `Novice pull-up program · 6 weeks · 5 days/week`, which is 46px
              for 70 characters in a 678px column. Measured across eight views
              at 1440: **23 headers carrying a subtitle, 1075px between them.**

              `flex-wrap` + `items-baseline`, so this is not a cap on the
              subtitle's length — a long one still takes its own line, which is
              the behaviour every card has today. What changes is the short
              ones, which is most of them. The baseline is what makes it read
              as one line rather than two things that happen to be adjacent:
              the title is `text-title` and the subtitle `text-body`, and
              aligning their boxes instead would sit the smaller text high and
              leave it floating above the title's baseline.
            */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <div className="flex min-w-0 items-center gap-1.5">
              {/* Wraps, never truncates. A title clipped to "Workout mi…" costs
                  more than a second line does — and these are 2–4 words. */}
              {/* A band keeps the heading at `heading` on every width. Cards grow
                  to `title` at sm because they are objects competing for
                  attention; bands are sections of one page, and a page with six
                  22px headings has no hierarchy left for the statement at the
                  top of it. */}
              {title && icon && (
                <span aria-hidden className="mr-1.5 grid size-9 shrink-0 place-items-center rounded-control bg-sec-soft text-sec-text">
                  <AppIcon as={icon} size="lg" />
                </span>
              )}
              {title && <h2 className={cn('min-w-0 text-heading leading-tight text-balance text-fg-1', band ? 'font-bold' : 'font-medium sm:text-title')}>{title}</h2>}
              {title && info && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" onClick={(e) => e.stopPropagation()} aria-label={infoLabel} title={infoLabel} className={`${CARD.headerButton} ${infoOnlyRepeatsSubtitle || band ? 'sm:hidden' : ''}`}>
                      <AppIcon as={Info} size="sm" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent aria-label={infoLabel} align="start" className="max-w-xs text-body text-fg-1" onClick={(e) => e.stopPropagation()}>{info}</PopoverContent>
                </Popover>
              )}
            </div>
            {/* No `leading-snug`. A subtitle is a sentence and it wraps — Gym's
                "Search wger's library, tap a card to view it, then add to your
                session" measured 15px on a 20.63px line, a ratio of **1.38**,
                on every card in the app whose subtitle runs past one line. The
                body token's own 1.55 is the readable figure; tightening leading
                is for titles, which do not wrap into paragraphs. */}
              {subtitle && <p className={flat ? 'text-body text-fg-2' : 'hidden text-body text-fg-2 sm:block'}>{flat && typeof subtitle === 'string' ? plain(subtitle) : subtitle}</p>}
            </div>
          </div>
          {/* `max-w-full` + `flex-wrap`, because `shrink-0` alone lets this
              cluster size to its content past the width of the page. Trackers
              ships seven controls here (Day/Week/Month, four layouts, wheel,
              settings); at 390px that measured 420px wide with its right edge
              at x=453, and no ancestor scrolls horizontally — so Month, three
              layouts, the wheel and the settings button were simply not on the
              screen and could not be reached. `shrink-0` stays: the header is
              `flex-wrap`, so a wide cluster still drops to its own line rather
              than squeezing the title to "M…". The cap only decides what
              happens once it is *on* that line and still too wide. */}
          <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">
            {right && <span className="contents" onClick={stopBubble}>{right}</span>}
            {showEnlarge && (
              <button onClick={(e) => { e.stopPropagation(); setLarge(true) }}
                aria-label={titleText ? `Enlarge ${titleText}` : 'Enlarge'}
                title="Enlarge"
                className={`${CARD.headerButton} opacity-70 transition-all duration-200 hover:scale-110 hover:text-sec-text group-hover/card:opacity-100`}>
                <AppIcon as={ArrowsOut} size="sm" />
              </button>
            )}
            {collapsible && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); toggle() }}
                aria-expanded={open}
                aria-label={titleText ? (open ? `Collapse ${titleText}` : `Expand ${titleText}`) : (open ? 'Collapse' : 'Expand')}
                className={CARD.headerButton}
              >
                <span className="caret-turn inline-flex" data-open={open}><AppIcon as={CaretDown} size="md" /></span>
              </button>
            )}
          </div>
        </header>
      )}
      {collapsible
        ? open && <div className="collapse-in">{children}</div>
        : children}
      {/* Portal to <body>: cards live inside a transformed ancestor (the
          zoom wrapper) which would otherwise make `position:fixed`
          relative to the card, not the screen · so the modal must escape them
          to truly centre on the viewport. */}
      {/* Escape closes it. `useFocusTrap` mentions Escape in a comment and
          never listened for it, so the enlarge modal could only be dismissed
          by clicking the backdrop or finding the × — which is a keyboard trap
          in everything but name, and this dialog is about to appear on
          fourteen more cards. Bound on the panel rather than the document so
          two stacked dialogs cannot both close on one press. */}
      {large && createPortal(
        <div
          className={CARD.modalBackdrop}
          onClick={() => setLarge(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setLarge(false) } }}
          role="dialog"
          aria-modal="true"
        >
          <div ref={modalTrap} className={CARD.modalPanel} onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                {title && <h2 className="truncate font-display text-title font-medium text-fg-1">{title}</h2>}
                {subtitle && <p className="mt-0.5 text-body text-fg-2">{subtitle}</p>}
              </div>
              <button onClick={() => setLarge(false)} aria-label="Close" className="shrink-0 text-fg-2 hover:text-fg-1"><AppIcon as={X} size="lg" /></button>
            </div>
            {/* Charts mark their plot area with role="img"; CARD.modalChartHeight
                forces it tall so the chart genuinely enlarges, not just widens. */}
            <div className={`text-heading ${CARD.modalChartHeight}`}>{children}</div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}

/**
 * A bordered metric tile: a big number/value over a small label.
 * Replaces the ad-hoc `Stat` blocks scattered across Fitness/Focus/Trackers.
 * Becomes a button (with press affordance) when `onClick` is given.
 *
 * **The figure is `fg-1`. `color` tints the icon, not the number.**
 *
 * It used to tint the number, and 85 of the 86 call sites pass a colour, so
 * almost every tile in the app rendered its value in an accent. Read across a
 * row, those accents are a rotation and not a reading: Focus goes mauve, peach,
 * green; Gym goes mauve, blue; Coaching goes mauve, green, teal; Challenges
 * goes peach, blue, mauve. Nothing about "Days left" is blue. The next tile
 * added to any of those rows would simply take the next colour in the cycle.
 *
 * Four differently-coloured numbers side by side promise four different kinds
 * of thing, and these are all just figures — so the colour was not merely
 * decorative, it competed with the colour on the same screens that *is* a
 * reading: a trend arrow, a score banded at a threshold, a warning. Those are
 * legible now that nothing shouts over them.
 *
 * Moving the tint to the icon rather than deleting it keeps the tiles from
 * going grey and, more usefully, puts the decoration somewhere the eye already
 * reads as decoration. **That left 45 call sites passing a colour and no icon,
 * which drew nothing** — including four "accents" on Trackers that an audit
 * counted as rendered. They are gone now (BUJO-278), and the prop union below
 * makes the same mistake a type error instead of an invisible one.
 *
 * Two of the deleted ones did compute their colour from the value — DUPR
 * "Change" and pickleball "Net". Neither got an icon back: both already print
 * their own `+`/`−`, and a sign reads in greyscale where a hue does not.
 *
 * The rule: **a figure is `fg-1` unless its colour is computed from its value.**
 * If you cannot name the threshold, it does not get a colour.
 */
export function StatTile({
  label,
  value,
  color = 'text',
  icon,
  onClick,
  title,
  compact = false,
  className = '',
}: {
  label: ReactNode
  value: ReactNode
  onClick?: () => void
  title?: string
  compact?: boolean
  className?: string
} & (
  /**
   * `color` tints `icon` and nothing else, so passing one without the other
   * renders exactly nothing. That shipped on ~38 call sites — three accents on
   * Trackers were audited as "drawn" while being props only. The union makes it
   * a type error rather than a thing you have to remember. See BUJO-278.
   */
  | { icon: ReactNode; color?: string }
  | { icon?: undefined; color?: never }
)) {
  const flat = useContext(FlatCards)
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      title={title}
      className={cn(
        'rounded-card bg-ink-2 text-center shadow-raise',
        compact ? 'py-1.5' : 'py-3',
        onClick && 'cursor-pointer transition-colors hover:bg-ink-3',
        className,
      )}
    >
      {/* `.num` — the value is always a figure, so it gets mono tabular digits
          and stops jittering as it changes. Family only, never a size, so the
          type scale still owns how big it is. */}
      <div
        className={cn('num flex items-center justify-center gap-1 font-medium text-fg-1', compact ? 'text-heading' : 'text-title sm:text-title')}
      >
        {icon && <span style={{ color: onRaised(color) }}>{icon}</span>}
        {flat && typeof value === 'string' ? plain(value) : value}
      </div>
      <div className={cn('text-fg-2', compact ? 'text-micro' : 'mt-0.5 text-label')}>{label}</div>
    </Tag>
  )
}

/**
 * A `Card` whose body is a fixed-height, screen-reader-labelled chart figure.
 * `label` is the text alternative (role="img"); pass the chart as children
 * (usually a recharts `ResponsiveContainer`).
 */
export function ChartCard({
  title,
  subtitle,
  right,
  label,
  height = 'h-56',
  className = '',
  band = false,
  children,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  label: string
  height?: string
  className?: string
  /** Render as a Modernist band. Passed straight to `Card`. */
  band?: boolean
  children: ReactNode
}) {
  // Enlargeable by definition: every ChartCard gets the ⛶ → large-modal
  // behaviour from one place. CARD.modalChartHeight grows the role="img" plot
  // area in the modal so the chart truly enlarges.
  return (
    <Card title={title} subtitle={subtitle} right={right} className={className} band={band} enlargeable>
      <div className={`${height} w-full fig-fixed`} role="img" aria-label={label}>
        {children}
      </div>
    </Card>
  )
}

/**
 * `cn`, not a template string — and that is a bug fix, not tidying.
 *
 * Both of these carry `w-full` in their base. Concatenating the caller's
 * `className` onto it ships **both** width utilities and lets CSS source
 * order decide, which `w-full` wins. So every call site that passed a width
 * was silently ignored: Pickleball asked for `w-20` on its minutes field and
 * measured **889px**, taking a whole row under the chip group it was meant to
 * sit inside. Nine more call sites across seven files were doing the same.
 *
 * `cn` is tailwind-merge — it drops the earlier utility of a conflicting
 * pair, so the caller wins, which is what a `className` prop means
 * everywhere else in this codebase.
 */
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn('min-h-11 w-full rounded-control border border-ctl-ring bg-ink-2 px-3 py-2 text-body text-fg-1 transition-colors placeholder:text-fg-2 hover:bg-ink-3 focus-visible:border-ring focus-visible:bg-ink-2 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none', className)} />
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn('w-full rounded-control border border-ctl-ring bg-ink-2 px-3 py-2 text-body text-fg-1 transition-colors placeholder:text-fg-2 hover:bg-ink-3 focus-visible:border-ring focus-visible:bg-ink-2 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none', className)} />
}

/** A 0–10 slider with a colored value chip. */
/*
 * `Slider` lived here. It is gone, replaced everywhere by
 * `components/fields/SegmentScale` — a range input cannot represent "not
 * answered", and every rating field in this app is unanswered most of the
 * time. The mitigation (park unset at the midpoint, dim the track) traded a
 * wrong reading for a confusing one; eleven dots and a `—` do not have the
 * problem at all.
 */

/**
 * PILL · the small rounded label that says "this thing has a state".
 *
 * There were ~30 hand-rolled copies of this across the views, each re-deciding
 * its padding, its text size and — worse — its own wash opacity (`22` here,
 * `33` there, for the same visual intent). This is the one implementation.
 *
 * `tone` is the axis that actually varies in the app:
 *
 * - `wash`  — accent text on a 13% wash of the same accent. The dominant idiom:
 *             a state that belongs to a colour (streak, band, readiness, tag).
 * - `muted` — neutral surface, secondary text. Counts and metadata that should
 *             not compete with content ("HALT 3", "chest").
 * - `solid` — accent fill, crust text. Rare on purpose: a filled pill reads as
 *             the loudest thing on the screen, which a label almost never is.
 *
 * A pill is not a button. If it is clickable, use `Button` — the two look
 * similar and have nothing else in common.
 *
 * Note: `wash` puts accent colour on a tinted background, which is exactly the
 * pairing measured as failing AA in latte (see TASKS.md §I1). Now that every
 * pill reads its colour from here, that is a one-file fix when I1 is decided,
 * instead of thirty.
 */
export function Pill({
  children,
  color,
  tone = 'wash',
  size = 'label',
  title,
  className = '',
}: {
  children: ReactNode
  /** Catppuccin token name (`mauve`, `green`, …). Omit for the neutral pill. */
  color?: string
  tone?: 'wash' | 'muted' | 'solid'
  /** Named for the type step it sits on, so the size is never a guess. */
  size?: 'micro' | 'caption' | 'label'
  title?: string
  className?: string
}) {
  const sizes = {
    micro: 'gap-0.5 px-1.5 py-0.5 text-micro',
    caption: 'gap-1 px-2 py-0.5 text-caption',
    label: 'gap-1 px-2 py-0.5 text-label',
  } as const
  const accent = color ? cat(color) : null
  // I1, decided. The wash tone paints `accent` at 13% over the card and then
  // sets the text to the same accent — which pulls the background toward the
  // text and cost this pairing AA in every light theme. Both tones now derive
  // their text colour from the background they actually land on, rather than
  // assuming. See `readableOn` / `onAccent` in lib/colors.
  const style =
    tone === 'solid' && accent
      ? { background: accent, color: onAccent(accent) }
      : tone === 'muted' || !accent
        ? { background: cat('surface1'), color: readableOn(cat('subtext0'), cat('surface1')) }
        // `washStyle` is this branch, lifted out. It was the only correct copy
        // of the idiom in the app and ten call sites hand-wrote their own.
        : washStyle(accent)
  return (
    <span
      title={title}
      className={cn('inline-flex shrink-0 items-center rounded-pill', sizes[size], className)}
      style={style}
    >
      {children}
    </span>
  )
}

/**
 * EMPTY STATE · what a view says when it has nothing to show.
 *
 * A bare "nothing here" line tells the user they are stuck; an empty state with
 * a reason and a way forward tells them what to do next. `children` alone still
 * renders the old one-line form, so existing call sites are unchanged — pass
 * `icon` / `hint` / `action` to get the fuller treatment.
 */
export function Empty({
  children,
  icon: Icon,
  hint,
  action,
}: {
  children: ReactNode
  icon?: IconGlyph
  hint?: string
  action?: { label: string; onClick: () => void }
}) {
  if (!Icon && !hint && !action) {
    return <p className="py-6 text-center text-body text-fg-2">{children}</p>
  }
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      {Icon && (
        <span className="grid size-10 place-items-center rounded-pill bg-ink-2 text-fg-2">
          <AppIcon as={Icon} size="md" />
        </span>
      )}
      <p className="text-body font-medium text-fg-1">{children}</p>
      {hint && <p className="max-w-xs text-label text-fg-2">{hint}</p>}
      {action && (
        <SButton variant="secondary" size="sm" className="mt-1" onClick={action.onClick}>
          {action.label}
        </SButton>
      )}
    </div>
  )
}

/**
 * SEGMENTED · mutually-exclusive choice (theme, units, range).
 *
 * Built on Radix `ToggleGroup` rather than hand-rolled buttons, so roving
 * focus, arrow-key navigation and the radio-group semantics come from the
 * primitive instead of being approximated. The API is unchanged — ~30 call
 * sites pass `value` / `onChange` / `options` and did not move.
 *
 * Two details the primitive does not decide:
 *
 * - **Radix speaks strings.** Callers pass numbers as often as strings (week
 *   counts, font scales), so values round-trip through their string form and
 *   are mapped back to the original option on the way out. Comparing the
 *   stringified value also means `26` and `'26'` cannot silently disagree.
 * - **Deselect is refused.** A single-select ToggleGroup emits `''` when you
 *   click the active item again, which for a *choice* means "no theme" or "no
 *   range" — states this app has no representation for. That event is dropped.
 *
 * Selected takes the accent **wash**, never the fill: a filled segment reads as
 * the primary action on the screen, and it is a choice you already made. The
 * label uses `brand-text`, which is the accent tuned to stay legible on that
 * wash in all five themes.
 */
export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  tone = 'accent',
  size = 'default',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  /**
   * `touch` raises each segment to a 44px target (WCAG 2.5.5). Opt-in rather
   * than the default because ~30 call sites are desktop-dense surfaces where a
   * 44px row would be the tallest thing in a stat header — but any segmented
   * control that is a *primary* control on a phone should ask for it. The Today
   * surface switcher is the first.
   */
  size?: 'default' | 'touch'
  /**
   * `accent` — the wash-filled active segment, everywhere outside the Body
   * cluster. `neutral` — a plain raised fill, for the page-contract StatBar,
   * where a page is allowed one accent-filled control and spends it on the
   * primary button. A mode toggle that also fills with accent makes two.
   */
  tone?: 'accent' | 'neutral'
}) {
  const neutral = tone === 'neutral'
  return (
    <ToggleGroup
      type="single"
      // Roving focus off, deliberately. With it on, Radix gives the group a
      // single tab stop — and measured on the rendered page every item came out
      // `tabIndex: -1`, so the control could not be tabbed into at all. That is
      // a regression against the plain buttons this replaced. Each segment is
      // its own tab stop now, which is exactly how it behaved before; the cost
      // is arrow-key traversal, which nothing in the app relied on.
      rovingFocus={false}
      value={String(value)}
      onValueChange={(next) => {
        if (!next) return // clicking the active segment must not clear the choice
        const match = options.find((o) => String(o.value) === next)
        if (match) onChange(match.value)
      }}
      className="inline-flex rounded-control bg-ink-2 p-0.5"
    >
      {options.map((o) => {
        const selected = String(o.value) === String(value)
        return (
          <ToggleGroupItem
            key={String(o.value)}
            value={String(o.value)}
            // Selected colour set inline, and bound to `--brand-text` rather
            // than the `@theme` alias `--color-brand-text`.
            //
            // Two reasons, both found by measuring rather than reasoning. The
            // vendored `toggleVariants` already ships
            // `data-[state=on]:text-accent-foreground`, so a competing
            // `data-[state=on]:text-*` class of equal specificity is resolved
            // by stylesheet order, not by us. And the `@theme` alias did not
            // track the theme on this element — the raw per-theme variable
            // does, in all five.
            // The neutral tone keeps the raw-variable lesson above: it just
            // has no colour to set, so it inherits `--color-fg-1` from the
            // class list instead of overriding with the brand text colour.
            style={selected && !neutral ? { color: 'var(--brand-text)' } : undefined}
            className={cn(
              'h-auto rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-body text-fg-2 hover:bg-transparent hover:text-fg-1 data-[state=on]:font-medium data-[state=on]:shadow-raise',
              size === 'touch' && 'min-h-11 px-4',
              neutral ? 'data-[state=on]:bg-ink-3 data-[state=on]:text-fg-1' : 'data-[state=on]:bg-brand-wash',
            )}
          >
            {o.label}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
