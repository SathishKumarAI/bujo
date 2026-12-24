# Cadence redesign: start here

This folder is a design handoff for Cadence, the personal journal web app in this project (habits, tasks, training, food, mood, reading). It runs locally at `http://localhost:4310`.

Read this file first. It tells you what each file is, what to build, in what order, and where to stop and ask.

## What you should know before anything else

- **The designer never saw the source code.** Everything here was made by looking at the running app in a browser. File names, components, data shapes and state handling are unknown to this handoff. Your first job is to read the project and map the designs onto the real code.
- **The mockups are pictures of a target, not code to paste.** They were drawn in a separate design tool with sample data. Names, numbers and dates in them are examples. Use the app's real data.
- **Nothing in the app has been changed yet.**
- **The owner is not a front-end developer.** Explain what you did in plain words, show before and after, and ask before anything risky.

## The work has two phases

| Phase | What | Look | Brief |
| --- | --- | --- | --- |
| 1 | Three safe changes: undo and backup, correct wrong messages, one Search or add box | Keep the app's current look | `1-first-changes/first-changes.md` |
| 2 | Full redesign of every page | New look, round two | `2-full-redesign/redesign-prompt.md` |

Do phase 1 first. Do not start phase 2 until the owner says so. Phase 1 fixes real problems and proves you understand the code, with little risk.

## Rules for both phases

1. Read the project first. Report in a few lines: framework, how data is stored, how routing and `?view=` addresses work, how themes work, how undo works, what tests exist.
2. Work on a Git branch. If the project has no Git, ask before changing anything.
3. Never change the format of saved data, and never delete or reset entries. If a change needs a new data format, stop and ask.
4. Every existing feature stays reachable. Simplify by grouping and by showing less at once, not by deleting.
5. Keyboard shortcuts and old `?view=` addresses keep working. Old addresses redirect to the new place.
6. Reuse what exists (undo and redo, JSON export, command palette, Quick add, Ask Relay, speech input) before writing new code.
7. Work in small steps. After each step, stop, show what changed, and wait for an OK.
8. Run the existing tests after every step. Add tests for new logic.
9. No text under 13 px. No button or target under 44 px tall. Color is never the only sign of meaning.
10. Check each page at 1440 px and 390 px wide, by keyboard alone, and in one light and one dark theme.

## What is in this folder

```
cadence-redesign/
  START-HERE.md                  this file
  1-first-changes/
    first-changes.md             the brief for phase 1
    change-1-undo-and-backup.png
    change-2-correct-messages.png
    change-3-search-or-add.png
  2-full-redesign/
    redesign-prompt.md           the full brief for phase 2, about 10,000 words
    design-tokens.css            colors, type, sizes and corners as CSS variables
    mockups-desktop/             one picture per page, 1440 px wide
    mockups-phone/               pictures at 390 px wide
    mockups-new-flows/           new behavior: Next up, Search or add, workout mode,
                                 rest timer, sorting old tasks, weekly review
    mockup-markup/               the markup behind each mockup, for exact values
  3-current-app-screenshots/     the app as it is today, one picture per page
  overview/                      everything on a few sheets, a PDF, and the measurements
```

## How to use each kind of file

- **`redesign-prompt.md`** is the main brief for phase 2. Sections 1 to 4 give the goal, the problems, the navigation and the visual system. Section 5 goes page by page, card by card, with the reason for each change. Sections 6 to 8 cover shared behavior, targets, order of work and new flows. The last part, “Every button, one decision each”, lists about 180 existing controls with a decision for each: keep, move, merge, rename or remove. Check that list whenever you touch a control.
- **Mockup pictures** show layout, grouping, wording and size. Look at the picture for a page before you build it.
- **`mockup-markup/*.html`** are text references. Read them for exact padding, font sizes, colors and wording. They use a design tool's own tags (`<x-dc>`, `<sc-for>`, `{{ name }}`) and will not run in a browser on their own. Do not copy the tags or the inline styles into the app. Rebuild each part with the app's own components and `design-tokens.css`.
- **`3-current-app-screenshots/`** show how each page looked when it was reviewed on December 21, 2026. Compare them with the running app, which is the truth.
- **`overview/measurements-round-two.json`** holds the per-page counts behind the targets in section 7 of the brief.

## If two sources disagree

1. The owner's latest instruction wins.
2. Then the rules in this file.
3. For layout, color and shape: the round two mockups and `design-tokens.css` win over older wording in section 5 of the brief. Section 5 still decides what each card is for and what it contains.
4. For behavior and wording of messages: the brief wins over the pictures.
5. If still unclear, choose what helps the person finish the page's job faster, and say which you chose in one sentence.

## Page index

Each row is one page. “Brief section” is the heading to search for in `redesign-prompt.md`, section 5.

| Page | Today's app (`3-current-app-screenshots/`) | Desktop mockup (`mockups-desktop/`) | Phone mockup (`mockups-phone/`) | Markup (`mockup-markup/`) | Brief section |
| --- | --- | --- | --- | --- | --- |
| Today | `Today.jpg` | `Today.png` | `Today-phone.png` | `Today.html` | “Today” |
| Plan: Week | `Week.jpg` | `Week.png` | none | `Week.html` | “Plan: Week” |
| Plan: Month | `Month.jpg` | `Month.png` | `Month-phone.png` | `Month.html` | “Plan: Month” |
| Plan: Goals | `Goals.jpg` | `Goals.png` | `Goals-phone.png` | `Goals.html` | “Plan: Goals” |
| Plan: Challenges | `Challenges.jpg` | `Challenges.png` | `Challenges-phone.png` | `Challenges.html` | “Plan: Challenges” |
| Body, Train: Hypertrophy program | `Program.jpg` | `Program.png` | `Program-phone.png` | `Program.html` | “Body, Train: Hypertrophy program” |
| Body, Train: Strength | `Strength.jpg` | `Strength.png` | none | `Strength.html` | “Body, Train: Strength” |
| Body, Train: Pull-ups | `Pull-ups.jpg` | `Pull-ups.png` | none | `Pull-ups.html` | “Body, Train: Pull-ups” |
| Body, Train: Home workout | `Home-workout.jpg` | `Home-workout.png` | none | `Home-workout.html` | “Body, Train: Home workout” |
| Body, Train: Cardio | `Cardio.jpg` | `Cardio.png` | none | `Cardio.html` | “Body, Train: Cardio” |
| Body, Train: Pickleball | `Pickleball.jpg` | `Pickleball.png` | none | `Pickleball.html` | “Body, Train: Pickleball” |
| Body, Train: Pickleball coaching | `Coaching.jpg` | `Coaching.png` | none | `Coaching.html` | “Body, Train: Pickleball coaching” |
| Body: Nutrition | `Nutrition.jpg` | `Nutrition.png` | none | `Nutrition.html` | “Body: Nutrition” |
| Body: Recovery | `Recovery.jpg` | `Recovery.png` | none | `Recovery.html` | “Body: Recovery” |
| Body: Cycle | `Cycle.jpg` | `Cycle.png` | none | `Cycle.html` | “Body: Cycle” |
| Mind: Mindset | `Mindset.jpg` | `Mindset.png` | none | `Mindset.html` | “Mind: Mindset” |
| Mind: Reading | `Reading.jpg` | `Reading.png` | none | `Reading.html` | “Mind: Reading” |
| Mind: Collections | `Collections.jpg` | `Collections.png` | none | `Collections.html` | “Mind: Collections” |
| Mind: Focus | `Focus.jpg` | `Focus.png` | none | `Focus.html` | “Mind: Focus” |
| Insights | `Insights.jpg` | `Insights.png` | none | `Insights.html` | “Insights” |
| Settings | `Settings.jpg` | `Settings.png` | `Settings-phone.png` | `Settings.html` | “Settings” |

Extra mockups with no page in today's app:

| Mockup | What it is | Brief section |
| --- | --- | --- |
| `mockups-desktop/Navigation.png` | The top bar, section colors and where every old page went | 3 |
| `mockups-desktop/History.png` | One training history page for every sport | 8.6 |
| `mockups-desktop/Guides.png` | One page for every guide and library | 8.6 |
| `mockups-new-flows/1-today-with-next-up.png` | Today suggests the one next step | 8.2 |
| `mockups-new-flows/2-search-or-add.png` | One box that reads a sentence and shows what it will save | 8.3 |
| `mockups-new-flows/3-workout-mode.png` and `4-rest-timer.png` | One set at a time, large − and + buttons, automatic rest timer | 8.4 |
| `mockups-new-flows/5-sort-old-tasks.png` | Overdue tasks one at a time, every choice can be undone | 8.5 |
| `mockups-new-flows/6-weekly-review.png` | Three short steps | 8.8 |
| `mockups-phone/New-*.png` | The same flows at phone width | 8.1 |

## The new design in ten lines

1. A top bar replaces the sidebar: Cadence, five sections (Today, Plan, Body, Mind, Insights), “Search or add”, Settings.
2. At 600 px wide and below, the five sections move to a bar at the bottom.
3. Each section has one color. The selected section, the page header and the main button use it.
4. Every page starts with a colored header: where you are, where things stand, the next action, and the tabs.
5. Body has a row of training buttons under its header: Hypertrophy, Trainer, Strength, Pull-ups, Home workout, Cardio, Pickleball. Remember the last choice.
6. Cards are white with 20 px corners, no border and no shadow, on a 12-column grid. What to do now comes first.
7. One filled main button per screen. Second buttons use the soft section color. Links have no box.
8. Habits, foods and routines are large tiles. Numbers use − and + buttons. On and off settings are switches.
9. One font, Figtree. Nothing under 13 px.
10. After every change, a message at the bottom offers Undo.

## Suggested order for phase 2

Follow “Order of work” in section 7 of the brief. In short:

1. Add the values from `design-tokens.css` to the theme system, mapped to every theme.
2. Build shared parts: button, field, tile, chip, stepper, switch, card, list row, progress ring, tabs, page header.
3. Build the top bar, the phone bottom bar, the training buttons and redirects from old addresses.
4. Today, then Program, then Week.
5. The other training pages, then Nutrition, Recovery, Cycle, the Mind pages, Insights, Settings.
6. The new flows in section 8.
7. Phone, keyboard and theme checks on every page.

After each numbered step, show before and after screenshots at 1440 px and 390 px, and list anything moved behind a link.

## Open questions for the owner

- Rest time after 11 reps. The program gives rest times for 8 to 10 reps and for 12 or more. The mockups use 2 minutes for 11. Ask before building the rest timer.
- Whether to use round two (this folder) or the calmer round one for the full redesign. Round two is the current choice. It averages 20 controls per page against 52 today; round one averaged 15.
- The measurements show less clutter, not proven ease of use. Suggest a quick test with real use before removing any old entry point.

## A first message the owner can paste

> Read `cadence-redesign/START-HERE.md` and `cadence-redesign/1-first-changes/first-changes.md`. Then read this project's code and tell me, in plain words, how it is built and where each of the three changes would go. Do not change anything yet.
