# Next session: the sub-screen review

**Done, 2026-12-23.** Every step below is merged: shared fixes 1 to 6 (#638),
the top bar, header and icons (#637), Recovery (#630, #641), training pages
and History (#639), Insights and Today (#642), Plan, Nutrition, Cycle and Mind
(#643), then a color, type and motion audit (#644). Kept as the record of what
was asked.

Start here. The owner's newest handoff is `docs/handoff/cadence-redesign_v2.zip`
(untracked, December 22, 17:22). Its only new folder,
`4-sub-screen-review/`, is copied into the repo at
`docs/redesign/sub-screen-review/`: the review (`sub-screen-changes.md`),
eight mockups with their markup, and the icon overview. **Newest wins**: where
it differs from the earlier `2-full-redesign/` mockups, follow it.

The finding in one line: the first view of every page follows the redesign,
and the sections that open inside a page (folds, panels, "Log in detail",
"Patterns and reference", expanded rows) are still the old design.

## Owner answers (December 22)

| Question | Answer | Where |
|---|---|---|
| Recovery's detailed log: drop its urge mode? | Yes: "drop the urge mode" | #630: Log a moment is the one urge form; Count what happened and Restart my streak are a row each |
| Private labels on by default? | Yes | #630: on for new journals, an existing journal keeps names shown until the switch is used; the switch is on the Recovery page |

## Already in progress when this was written

Six follow-up branches from the "complete all of them" request, pushed but not
merged at the time of writing. Check `gh pr list` and `git branch -r` first;
each one covers part of the review.

| Branch | Covers in the review |
|---|---|
| `fix/shared-controls` | Fix 5 in part (shared field, button, Card enlarge and collapse icons), fix 6 in part (chart ticks to 13px, day strip), corner menu items to Settings (Top bar item, in part) |
| `feat/today-followups` | Today title and Next up sources; not the review's "one task open at a time" |
| `feat/bulk-undo-people` | Not in the review |
| `feat/workout-mode-more` | Not in the review |
| `feat/cycle-history-followups` | Not the review's History items (one row open, side panel, keep the training row) |
| `docs/folder-readmes` | Not in the review |

## Order of work

The review's own order (its last section), mapped to the code.

| Step | What | Where in the code |
|---|---|---|
| 1 | **Old purple out.** Charts, bars, rings, heat-map cells and icons take their section color: `sec-deep` main series, `sec-mid` others, `sec-soft` grounds. Purple only in Mind | The violet is the `mauve` palette token: `cat('mauve')`, `color: 'mauve'`, `tone: 'mauve'` at 125 call sites in 75 files (`grep -rn "'mauve'" src`), plus 6 literal hexes (`#6c4cf0`, `#8970f3`, `#a794f6`) in `index.css`, `lib/colors.ts`, `lib/themes.ts`. A chart cannot read a CSS variable through `cat()`; add a section-aware helper in `lib/colors.ts` (it already resolves per theme) rather than 125 hand edits |
| 2 | **One panel card** for opened content: white, 20px corners, 24px padding, 19px bold title, no rules between panels, no card in a card | `components/ui.tsx` `Card` (`band` is the ruled variant most opened panels use), `components/page/PanelCard` if present |
| 3 | **One disclosure row**: full width, white, 56px, 16px corners, label left, chevron plus Show or Hide right, a quiet count when it holds panels | `components/page/MoreLink.tsx` (new in v2.0.0) and `DisclosureRow.tsx`: make them one component |
| 4 | **No carousels**: panels of the selected tab in a two-column grid | `components/page/SectionRail.tsx` and Recovery's rail (`views/NoFap.tsx`, `lib/recoveryCards.ts`) |
| 5 | **44px everywhere in sub-screens**: row checkboxes and select circles (20px), carousel dots, row Edit and ×, "Watch form" (a quiet link in the section color, not red), muscle chips, Week/Month/Year switches, Settings small buttons, outside links | `components/VideoLink*` (red), `program/ExerciseList`, `plan/OverdueCard`, `gym/**`, `ui/seg.tsx` |
| 6 | **13px floor in sub-screens**, charts included | `page/chartStyle.ts` `CHART_FONT`; Today's "How the day adds up", Strength, Focus |
| 7 | **Recovery**, review items 3 to 8 and 10 (1, 2 and 9 are done in #630), then stop and show the owner | `views/NoFap.tsx`, `components/recovery/**`. Restart confirmation: "Restart your 16-day streak? Your best (24 days) and total (58 days) are kept." One name per thing: `Nicotine` vs "Smoking" is `lib/addictionUnits.ts` against the urge presets (`URGE_PRESETS`, CLAUDE.md trap COD-251) |
| 8 | **History**: one row open, the editor in a side panel; Cardio and Pickleball get one "See all in History" link instead of their own record; History and Guides keep the training row with themselves selected | `views/History.tsx`, `shell/TrainRow.tsx`, `views/Fitness.tsx`, `views/Pickleball.tsx` |
| 9 | **Program and Pull-ups**: only the current exercise has controls; other rows show name and target | `components/program/ExerciseList.tsx` |
| 10 | **Insights**: Mood and sleep in three groups (Mood, Sleep, What moves them), Habits in two (Consistency, Streaks), Records one tile style with a Locked word | `views/Insights.tsx`, `lib/insightsFilter.ts`, `components/insights/**` |
| 11 | **The rest**, in the review's page order: Today (one task open; split "How the day adds up"), Month analytics closed by default, Challenges' 75 day buttons as one control, Strength, Nutrition (eight food tiles, three trend cards), Cycle (fold closed, chips not 16px checkboxes), Mindset (chips wrap), Reading (one book open), Focus (typing behind one row; drop Timer color) | the page folders |
| 12 | **Smaller top bar and header, and icons** (from the mockups, `Icons.png`): top bar 52px, a 36px Search or add field, sections and Settings as icon over a 13px label in 76px targets with a 3px underline, no pill; page header one row of about 84px, title 24px; one outline icon set (Lucide style, 20px, 1.7 line), card titles with an icon in a 36px soft square, no emoji | `shell/SectionBar.tsx`, `shell/SectionNav.tsx`, `shell/PageHeader.tsx`, `components/icons.tsx`. Both `lucide-react` and `@phosphor-icons/react` are installed today, which is the mixed set the review asks to end: move to Lucide (the review's example) through `icons.tsx` and drop Phosphor once nothing imports it |

After each step: before and after screenshots of the opened sub-screen at 1440
and 390, the tests, and the browser gates. The review did not check phone
width, dark themes, Settings' other tabs, Breathe now or See all and edit:
check those as you go.

## Rules that still apply

From `START-HERE.md` and `CLAUDE.md`: never change saved data, keep every
feature reachable in two steps, Undo after every change, 44px targets, 13px
text, one filled button per screen, color never the only sign. Agents in
`.claude/worktrees/` run about half the test suite (vitest excludes that path):
run the full gates from the main checkout before any merge.
