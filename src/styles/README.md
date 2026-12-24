# src/styles

Global CSS, imported once from `src/index.css`. Each file says in its header
what it owns and what it does not.

| Change | File |
|---|---|
| A theme's palette, a new theme, the card and control surfaces | `../index.css` (one `:root[data-theme]` block per theme) and `../lib/colors.ts` (the same palette for `cat()`) |
| A section's color (Today, Plan, Body, Mind, Insights) in every theme | `sections.css` |
| What a color, size, radius or shadow is FOR (`fg-1`, `brand`, `text-body`, `rounded-card`) | `tokens.css` |
| The three-zone page layout of the Body pages | `layout.css` |
| One section per screen | `section-screen.css` |
| Phone forms, inset groups, segmented controls, sheets | `phone.css` |
| The phone exercise card | `phone-exercise.css` |
| How Cadence draws a page: the day's ink, black rules, one solid button, the visible label over a text box (`.field-label`, not drawn in other themes) | `cadence-day-ink.css` |
| Settings rows on every device | `phone-settings.css` |
| The phone Help page | `phone-help.css` |
| Rest clock and interval timer controls | `phone-timer.css` |
| Tap feedback and reveal motion | `touch-motion.css` |
| The Cycle page's calendar marks, its meaning colors as page variables, and Print for my doctor | `cycle.css` |
| A duration or easing curve (`--dur-quick`, `--ease-standard`), Tailwind's default transition | `../index.css` (the motion block); rationale in `docs/redesign/design-audit.md` |

`npm run contrast` checks `index.css`, `lib/colors.ts` and `sections.css`
together: change a color in one and run it.
