# 2026-12-12 to 12-13: utility shell, Clay, and features from web research

Written to be read cold: what shipped, what was measured, what the owner
said, and what is still open. PRs #589 to #603, all merged with every gate
green. **Production is still at #586** (`index-vD7WmtKN.js`; `main` builds
`index-CBUIK9OM.js`). Deploying needs the owner's word.

## The asks, in the owner's words

- "Redesign this page to modern and more utility based" (scope: the whole
  app shell).
- "Update all the UI and UX and frontend and backend style for more
  optimization and a mobile friendly version", then "all in order".
- "Use these components wherever needed": Aceternity UI, then uiverse.io.
- "Redesign this page with the new thinking style" (Insights).
- "Timeline, is that good? if so build it."
- "Use this pattern on the other pages as well … more modularised code."
- "Update all the features and add more features, and do online web search
  using the agents", then "build recipes too".
- "Entire redesign and modernization, like the Claude app website", with
  "only build for now, test later", then "go".
- "Run the test gates in the background and build the code" (now a rule:
  `CLAUDE.md`, gates section).

## What shipped

| PR | What | Measured |
|---|---|---|
| #589 | Utility shell: book cover and page-turn gone, radii 8/6, bands 16px, rail rows 32px, key hints on hover | phone screenshots byte-identical; a11y found the Coaching badge the cover hid (4.24:1 dawn), fixed |
| #590 | React core out of the recharts chunk; Supabase SDK on demand | cold Today 1667 to 1032 KB, first content 4.4 to 2.7 s (throttled) |
| #591 | Desktop body 14px, heading 16px; Today's columns by container width | Habits column at 1024 was 8px, now 368px |
| #592 | Drawn habit tick (uiverse checkbox idiom, CSS only) | dashoffset 1 to 0 on the tap, no pop on load |
| #593 | Insights: one toolbar row, momentum tiles first | zone 2 110 to 39px; 1.24 to 1.14 screens |
| #594, #597 | Stateful Log button (Aceternity port, `motion` lazy) on six Log actions | no check on a bail; `motion` absent on Today |
| #595, #596 | History timelines on Fitness, Gym, Home workout; `lib/timeline.ts` | 2, 2 and 3 months; list structure fixed after two a11y failures |
| #598 | Streaks count scheduled days; opt-in "never miss twice" | a Mon/Wed/Fri habit done all three read 1, now 3 |
| #599 | Habits every N days; eight inline due-day checks onto `isScheduledOn` | four tests |
| #600 | Training load (minutes x RPE, this week against the four-week normal) | demo 1.61, a spike |
| #601 | Recipes from library foods, logged as one portion | 385 kcal portion saved and logged once, desktop and phone |
| #602 | Side rail 208 to 192px | |
| #603 | Clay and Clay Dark, the Claude-app look; Clay the default for new journals | Clay Dark's first a11y run 26 serious (secondary text 4.33, accent 4.49 / 4.04 on raised surfaces), foregrounds fixed, rescan 0 |

Backend measured, nothing to cut: `/api/sync` cold 1.05 s, warm 0.17 to 0.27 s.

## Findings, each now a rule

| Finding | Where the rule lives |
|---|---|
| A `manualChunks` rule swallows what its members share (React was in the chart chunk) | `CLAUDE.md` trap |
| A `background-image` under text makes every contrast check a silent pass (the book cover) | `CLAUDE.md` trap, COD-455 fixed |
| A stateful button is for an action whose button stays on screen; a control that closes on save has its closing as the receipt | `components/ui/README.md` |
| `motion` never reaches `index`: an `*-impl.tsx` behind a lazy door | `components/ui/README.md` |
| A helper exported from a component file fails `react-refresh`; it goes to `lib/` | `components/ui/README.md` |
| The static contrast gate checks accents on the page, not secondary text on a raised hover | this log; Clay Dark |
| A count of `<p>` in an act zone is not a finding; read them | `docs/WORKLOG.md` |
| `npm i` wipes the no-save playwright; reinstall at CI's pin `playwright@1.64.1` | `STATUS.md` |

## Not taken, and why

Aceternity vanish input, multi-step loader, animated tooltip, bento;
micronutrients; a readiness score without heart-rate data; anything that
needs a server. Reasons in `docs/QUESTIONS.md` Q12 and `docs/WORKLOG.md`.

## Open

- Deploy (owner's word).
- Phone pages in the Clay style (owner's decision: phone layouts were
  approved page by page).
- Editing a saved recipe's ingredients (needs the ingredients stored).
- The page title's serif home on desktop.
- Coaching roadmap: sticky labels without a scroll fill.
