# components/ui

The primitives every page draws with. One concern per file; a file imports
`lib/` and nothing above it. Shadcn-generated files (`dialog`, `popover`,
`tabs`, `tooltip`, `dropdown-menu`, `scroll-area`, `separator`, `switch`,
`toggle`, `toggle-group`, `resizable`, `alert-dialog`, `command`, `sonner`)
carry no header and are edited by the shadcn CLI, not by hand.

## Change to file

| Change | File |
|---|---|
| A button's look, size or the one-primary-per-screen rule | `button.tsx` |
| A Log action's receipt (ring while saving, check when saved) | `stateful-button.tsx`; `stateful.tsx` is the lazy door call sites import |
| The drawn habit tick (the check that draws itself in) | `tick.tsx`, keyframes in `src/index.css` |
| A history down a spine, grouped by month | `timeline.tsx` (frame), `timeline-impl.tsx` (scroll fill, lazy); grouping in `src/lib/timeline.ts` |
| A number with the range that gives it meaning | `Stat.tsx`, `statTiles.tsx`, `ring.tsx` |
| A big number with minus and plus (Pickleball's scoreboard) | `measure.tsx` |
| Chip rows and segmented scales in a logging form | `quickpick.tsx`, options in `quickpick.options.ts` |
| An iOS segmented control | `seg.tsx` |
| A phone form's inset group, rows, info row | `FieldGroup.tsx`, `cells.tsx`, `infoCell.tsx` |
| A bottom sheet | `sheet.tsx` |
| The phone's seven-day picker | `dayStrip.tsx` |
| A month or year of day cells | `day-grid.tsx` |
| Cards drawn flat on a phone (no fold, no info button) | `flatCards.ts` |
| The how-it-works note at the top of a phone page | `pageHint.tsx` |
| A checkbox ("this happened") as opposed to a switch | `checkbox.tsx` |
| A decorative dot or symbol | `dot.tsx` |

## Rules this folder keeps

- **`motion` never reaches `index`.** A component that needs it lives in a
  `*-impl.tsx` behind a `lazy()` door whose Suspense fallback is the plain
  drawing (`stateful.tsx`, `timeline.tsx`). Measured 2026-12-13: the chunk
  is absent on Today and present on the first page that uses it.
- **A helper is not exported from a component file.** `react-refresh`
  fails it; the helper goes to `src/lib/` (`lib/timeline.ts` is the case).
- **Tokens only.** `npm run design` greps this folder for a hex literal,
  comments included.
- **A stateful button is for an action whose button stays on screen.** A
  control that closes on save (an editor, the weekly review) unmounts
  before its check can show; its closing is the receipt. Found 2026-12-13
  on Save reflection, reverted.
- **A list is a list.** axe's `list` and `listitem` rules found the first
  timeline frame wrong twice (a decorative div inside `role=list`, then
  `<li>` cards in a `div`). `PanelCard` is an `<li>`; it needs a `<ul>`.
