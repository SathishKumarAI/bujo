# Cadence: sub-screen review and changes

Reviewed December 22, 2026, on the redesigned build at `http://127.0.0.1:5299/?demo=1`, in demo mode, in a 1707 px wide window. Nothing was saved or changed in the app.

## The main finding

The first view of every page follows the new design: top bar, colored header, tabs, white cards, one font, no text under 13 px. **The sub-screens do not.** A sub-screen here means anything that opens from a link or tab inside a page: "Log in detail", "Patterns and reference", "Trends and patterns", "Open guides", "All sets, warm-ups and the day", an expanded row, a chart panel.

Most sub-screens are still the old design placed under the new one. The same six problems repeat on almost every page, so fix them as shared parts first, then go page by page.

## How this was checked

On each of 27 views, every collapsed section was opened and the page was measured again with one script.

| Page | Controls, first view | Controls, all open | Words, first view | Words, all open | Page height, all open |
| --- | --- | --- | --- | --- | --- |
| Today | 32 | 94 | 153 | 378 | 2,927 px |
| Plan: Week | 25 | 28 | 186 | 225 | 1,578 px |
| Plan: Challenges | 90 | 92 | 626 | 632 | 952 px |
| Body: Strength | 19 | 67 | 114 | 428 | 2,718 px |
| Body: Pull-ups | 27 | 64 | 143 | 574 | 2,473 px |
| Body: Home workout | 21 | 33 | 195 | 537 | 2,293 px |
| Body: Cardio | 14 | 46 | 73 | 207 | 2,045 px |
| Body: Pickleball | 20 | 89 | 118 | 359 | 2,710 px |
| Body: History | 29 | 459 | 188 | 824 | 13,764 px |
| Body: Nutrition | 33 | 104 | 183 | 1,016 | 2,671 px |
| Body: Cycle | 59 | 68 | 283 | 497 | 3,128 px |
| Mind: Mindset | 9 | 32 | 119 | 570 | 1,802 px |
| Mind: Reading | 19 | 62 | 161 | 394 | 4,238 px |
| Mind: Focus | 38 | 44 | 331 | 331 | 2,281 px |
| Insights: Mood and sleep | 10 | 10 | 1,178 | 1,178 | 3,044 px |
| Insights: Habits | 4 | 4 | 1,432 | 1,432 | 1,750 px |

Goals, Guides, Collections, Coaching, Settings (Account tab) and the Insights overview had no sub-screen problems worth listing.

## Six shared fixes, in this order

### 1. Remove the old purple from every sub-screen

The old brand color `#6c4cf0` (and its lighter steps `#8970f3`, `#a794f6`) is still used in charts and progress bars inside sub-screens. It shows up in green, blue and dark sections, where it reads as a mistake.

Found on: Today (How the day adds up), Plan: Month (Month analytics), Strength (Muscle balance, Training volume), Home workout (history calendar), Cycle (chart line), Recovery (Current vs your best bar, Urge trend), Mindset (practice calendar), Focus (typing chart, timer color), Insights (Mood and sleep, Habits, Training, Records).

**Change:** every chart, bar, ring, heat-map cell and icon uses the color of its own section from `design-tokens.css`: `-deep` for the main series, `-mid` for the others, `-soft` for backgrounds. Purple is allowed only in the Mind section, and there it is `#4a2a8a`. Search the code for the three hex values above and for any shared "accent" variable still set to them.

### 2. Give sub-screen content the same card as the rest of the page

Opened sections sit directly on the gray page with thin rules between them: Recovery panels, Insights panels, Strength analytics. The first view uses white cards with 20 px corners.

**Change:** one white card per panel, 24 px padding, card title 19 px and weight 700 with an optional quiet note. No rules between panels, and no card inside a card.

### 3. Make "open more" links look like something you can open

Links such as "Log in detail: an urge, a count or a reset", "Patterns and reference", "Trends and patterns" and "All sets, warm-ups and the day" are plain text sitting on the page background. They are easy to miss, and when closed they leave a large empty area in the left column.

**Change:** one shared disclosure row. Full width of its column, white, 56 px tall, 16 px corners, label on the left, a chevron and the word Show or Hide on the right. When the area holds several panels, add a quiet count, such as "26 panels".

### 4. Replace carousels with a grid

Recovery shows its 26 panels one at a time, with previous and next arrows, a horizontal scroll bar and position dots that are 10 px tall. Seeing two panels takes two clicks, and they can never be compared.

**Change:** show the panels of the selected tab in a two-column grid of cards. Keep the tabs and the filter box. Remove the arrows, the scroll bar and the dots.

### 5. Bring small controls up to size

Top-level controls mostly meet the 44 px rule. Sub-screen controls do not.

| Control | Where | Height today |
| --- | --- | --- |
| Row checkboxes and select circles | Program, Pull-ups, Week, Challenges | 20 px |
| Carousel dots | Recovery | 10 px |
| Edit and × on rows | History, Cardio, Pickleball | 19 to 28 px |
| "Watch form" links, red and underlined | Program, Pull-ups, Cardio, Coaching | 19 px |
| Enlarge and Collapse icons on panels | Strength, Insights, Today, Cycle, Focus | 24 px |
| Muscle chips | Strength | 23 px |
| Week, Month, Year switch | Mindset, Home workout | 31 px |
| Small buttons | Settings | 31 px |
| Outside links | Focus (typing sites), Pickleball | 19 px |

**Change:** every one of these gets a target at least 44 px tall. A small icon can stay small if its button is 44 px. "Watch form" becomes a quiet link in the section color, not red, since red means a problem.

### 6. No text under 13 px inside sub-screens

First views have none. Opened sections do: Today (42 words), Strength (17 words), Focus (11 words). These are mostly chart axis labels and notes.

**Change:** 13 px minimum everywhere, charts included.

## Page by page

### Body: Recovery

This page was reviewed in the most detail. Its sub-screens are: Add strength or feelings; Log in detail with three modes (An urge, It happened, A reset); Patterns and reference with five tabs (Win or loss 2, Progress 6, Patterns 9, Plan 2, Reference 7); See all and edit; Breathe now.

1. **Two forms log the same thing.** "Log a moment" asks: held or gave in, what helped, what was it, strength, feelings. "Log in detail, An urge" asks the same five things again with different wording ("I held" against "I felt it and held") and different controls (strength as words in one, as 1 to 5 in the other; the selected number is yellow, a color used nowhere else).
   **Change:** keep one urge form, "Log a moment". Move the longer list of urge types and the "type your own" field into its "What was it?" control. Delete the urge mode from the detailed log.
2. **Rename what is left.** With the urge mode gone, "Log in detail" holds two different jobs. Show them as two disclosure rows: "Count what happened" and "Restart my streak".
3. **Count buttons are unclear.** In "It happened", each row shows buttons such as "+ 1, 2, 3, 5" or "+ 15m, 30m, 1h, 2h, 3h". One tap saves at once. It is not clear whether "3" means three more or three in total, and the only way back is a keyboard shortcut.
   **Change:** a − and + stepper per row with the day's total between them, and the shared Undo message after each tap.
4. **Restarting the streak needs a real confirmation.** "Restart the counter" is a soft button under two text fields.
   **Change:** ask once, in plain words, with the numbers: "Restart your 16-day streak? Your best (24 days) and total (58 days) are kept." Offer Undo afterward.
5. **Patterns and reference:** apply shared fixes 1 to 4. Also drop the counts from the tab names ("Win or loss 2" becomes "Win or loss"), and write the tab's one-line purpose under the tabs once, not beside a repeated heading.
6. **The same list appears three times.** "Recent" on the right, "Urges you logged" under Win or loss, and "See all and edit".
   **Change:** keep "Recent" with three rows and one link, "See all and edit", that opens the full list with Edit on each row. Remove the list from the Win or loss panel and keep only its summary.
7. **One name per thing.** The same item is "Nicotine" in the form and "Smoking" in the list. One row is named "Alone, late", which is a situation, not an urge.
8. **Plain words in the streak card.** "The ring & ladder track this one streak. Other urges (smoking, scrolling…) are logged + planned below." becomes "This ring counts your main streak. Other urges are counted separately."
9. **Privacy.** The page says private labels are off, and item names show in the form, the list and the panels. The brief asked for private labels on by default. Confirm with the owner, then turn them on by default for new installs and offer the switch on this page, not only in Settings.
10. **"Add strength or feelings"** works well. Keep it, and use its word chips (Faint to Overwhelming) as the single strength control.

### Today

- Task rows open into an inline edit form with a text field, an Important checkbox, Done and Delete. Several can be open at once. **Change:** one open at a time, and Delete asks through the Undo message, not a red link.
- "How the day adds up" opens the old dashboard: old purple charts, 20 px inputs, 42 words under 13 px, and the page grows from 1,876 to 2,927 px. **Change:** shared fixes 1, 2, 5 and 6, and split it into two disclosure rows, "Today's plan" and "Trends".

### Plan

- **Week:** select circles are 20 px. The overdue list is grouped by age with collapsible groups, which is good. Keep it.
- **Month:** "Month analytics" is open by default and uses old purple. **Change:** closed by default, shared fixes 1 and 2.
- **Challenges:** the first view has 90 controls, because each of the 75 days is a small button. **Change:** make the day grid one control (a picker that opens the chosen day) or make the cells plain marks that are not buttons. The five ✓ marks at 20 px become part of a 44 px tile target.

### Body: training pages

- **Program and Pull-ups:** each exercise row still has a checkbox, set circles, a red "Watch form" link, and the first row has a "What you did" box and a "Log set" button. That is three ways to mark the same set. The brief asked for one exercise at a time. **Change:** only the current exercise shows controls: its set circles and one main button. Other rows show name and target only. "Watch form" moves into the current exercise.
- **Pull-ups, Open guides:** opens 14 format cards and six more tabs on the same page, and the page grows to 2,473 px. **Change:** the link goes to the Guides page with Pull-ups selected.
- **Strength:** "All sets, warm-ups and the day" and "Balance, load and exercise lookup" open the old analytics. **Change:** shared fixes 1, 2, 5 and 6. Muscle balance uses the Body green for in range and the amber already used for under range, with the words "under" and "over" beside the number.
- **Cardio and Pickleball:** "Volume, sessions and bests" and "All sessions and matchups" repeat the History page inside each sport. **Change:** replace both with one link, "See all in History", with that sport already selected.
- **Home workout:** the history calendar uses old purple. Shared fix 1.
- **History:** every session row opens an edit form in place, and several can be open at once. With 20 rows open the page reaches 13,764 px and 459 controls. **Change:** one row open at a time, and the edit form in a side panel or dialog so the list does not jump.
- **History and Guides** lose the row of training buttons. **Change:** keep the row, with History or Guides shown as selected on the right.

### Body: Nutrition

- "Trends and patterns" and the food groups (Indian 40, American 64) open to 104 controls and over 1,000 words. **Change:** food groups show at most eight tiles with "Show all". Trends become three cards at most, with the rest on Insights.

### Body: Cycle

- 59 controls on the first view and 2,417 px tall, the longest first view in the app. "Mood, mucus, LH and more" is open by default. **Change:** closed by default. The log card shows temperature and three or four chips. Checkboxes at 16 px become chips.

### Mind

- **Mindset:** "Practice history" uses old purple and has a sideways-scrolling row of category chips. **Change:** shared fix 1, and let the chips wrap onto a second line.
- **Reading:** opening a book shows its whole detail in place, and with three books open the page is 4,238 px. **Change:** one book open at a time.
- **Focus:** the typing section (practice, speed and accuracy, outside links) is on the first view and makes the page 2,236 px. **Change:** move typing behind one disclosure row. "Timer color" is not needed once the timer uses the Mind color.

### Insights

- **Mood and sleep** has 15 panels and 1,178 words in one long page with no cards. **Change:** shared fix 2, and group the panels under three headings, each a disclosure row: Mood, Sleep, What moves them. Show the first group open.
- **Habits:** 11 panels. Same change, with two groups: Consistency and Streaks.
- **Records:** achievement tiles have borders in five different colors. **Change:** one tile style. Unlocked is filled with the soft section color, locked is plain with a lock icon and the word Locked.
- **Enlarge** icons on every panel are 24 px. Shared fix 5.

### Top bar

- The account icon with a "2" badge is still there. The brief removed it. **Change:** move its suggestions to Today's "Next up" and its menu items to Settings.

## Not checked

- Phone width (390 px) and dark themes.
- The Appearance, Sync and privacy, and Data tabs in Settings.
- "Breathe now" and "See all and edit" on Recovery. The session was interrupted before these could be viewed.
- Anything that saves. No entry was created, edited or deleted.

## Order of work for Claude Code

1. Shared fix 1 (old purple). It is one search and touches every page.
2. Shared fixes 2, 3 and 5 as shared components: panel card, disclosure row, 44 px targets.
3. Recovery, items 1 to 9. Stop and show the result.
4. History, then the "See all in History" links on Cardio and Pickleball.
5. Program and Pull-ups exercise rows.
6. Insights: Mood and sleep, Habits, Records.
7. The remaining pages in the order listed above.

After each step, show before and after screenshots of the opened sub-screen at 1440 px and 390 px, and run the tests. The rules in `START-HERE.md` still apply: never change saved data, keep every feature reachable, stop and ask when unsure.

## Mockups, icons and smaller top bars

Added December 22, after the review above. The pictures are in `mockups/` beside this file, each with its markup as a text reference (same rules as `2-full-redesign/mockup-markup/`: read for values, do not copy the tags).

| Mockup | Shows |
| --- | --- |
| `Icons.png` | The icon set, where each icon goes, and the smaller top bar and header |
| `Recovery.png` | One urge form, "Count what happened" open, two more rows closed |
| `Patterns.png` | Patterns and reference as a two-column grid of cards, in Body green |
| `Restart.png` | The confirmation before a streak restarts |
| `Program.png` | Only the current exercise has controls |
| `History.png` | One session open in a panel beside the list |
| `Strength.png` | Analytics panels as cards |
| `Insights.png` | Mood and sleep panels in three groups |

### Icons

- One outline set: 20 px, 1.7 px line, round ends, drawn on a 20 by 20 grid. Use one icon library across the app (for example Lucide, which matches this style) instead of mixing sets. The SVG paths in the mockup markup are a reference, not a requirement.
- One meaning per icon. The list in `Icons.png` is the starting set of 32.
- Card titles: icon in a 36 px soft square in the section color, then the title.
- "Open more" rows: icon, name, quiet note, then Show or Hide with a chevron.
- Main buttons and key links: an 18 px icon before the word.
- An icon always sits beside a word, except Remove, Show and Open, which need a 44 px target and a spoken name.
- Icons take the section color. Red and amber mean a problem only. No emoji in the interface.

### Smaller top bars

- **Top bar:** 52 px tall, down from about 68. Brand at the left, then a 36 px "Search or add" field. The five sections and Settings sit at the right, each as an icon above a 13 px label in a 76 px wide target, with a 3 px line in the section color under the selected one. No filled pill.
- **Page header:** one row, about 84 px tall, down from about 200. Title at 24 px with the status line under it on the left; the tabs and the one action on the right of the same row. It wraps to two rows only when the window is narrow. Corners 20 px.
- The row of training buttons under the Body header stays as it is.
- Phone width was not drawn for these. Keep the bottom bar from the earlier phone mockups, with the same icons.
