# Build prompt: "How this helps" on every page

> Superseded by Task 14 of the Cadence task list (branch `feat/how-this-works`). The button now says "How this works" and the panel has four parts: what the page is for, how to use it (three steps at most), words on this page (four at most), and a link to the full guide. "How it helps you" is gone. The words live in `src/lib/guide.ts`; the gate is `scripts/page-help-names.mjs`. This prompt is kept as the record of #674.

You are a front-end developer on Cadence (bujo), a private journal for habits, food, training, mood and focus. Vite, React 19, TypeScript, Tailwind v4. Read the repo root `CLAUDE.md` and `docs/handoff/CADENCE-UPDATE.md` (or `docs/handoff/CADENCE-UPDATE.md`, or the untracked `docs/handoff/CADENCE-UPDATE.md` in the main checkout) before you change a file.

## Goal

A person opens any page and, with one press, learns what the page is for, how to use it, and how it helps them. Nothing opens by itself. Nothing adds height to the page until it is asked for.

## Who it is for

Someone over fifty, on a laptop or a phone, who does not enjoy software. They read words, not icons. They do not want a tour.

## What exists (reuse it, do not build a second system)

| Piece | File | Today |
|---|---|---|
| Per-page guide entries (`why`, `how[]`, `keywords`) | `src/lib/guide.ts` `ENTRIES` | Shown only on the Help page |
| Guide coverage test | `src/lib/guide.test.ts` (find it) | Fails when a page has no entry |
| Page how-to points | `src/components/ui/pageHint.tsx` | Two pages use it |
| Bottom sheet | `src/components/ui/sheet.tsx` | Phone pop-ups |
| Section icons | `src/components/shell/sections.ts` `SECTIONS[].icon` | Header nav |
| Page title bar | `src/components/shell/PageHeader.tsx` (and `PageHeaderSlot`) | Every page's title |

## Steps

1. Extend `GuideEntry` with `helps: string[]`: one to three points that say what the person gets ("You see which habits slip on weekends"), not what the page does.
2. Rewrite every `ENTRIES` value in plain words. `why` is one sentence. `how` is two to four steps, each something the person can do now, using the words on the screen today (the Day tab has habit tiles, not a dot grid; there is no checkbox and no add bar on Today; capture is "Search or add" in the top bar). Open each page in the app before you write its entry. The update's Task 9 word list applies ("Save a copy", not "Export JSON").
3. Add `src/components/shell/PageHelp.tsx`: a button with the info icon and the words "How this helps", placed in `PageHeader` beside the title, on every page that has an entry. It is `aria-haspopup="dialog"`. It opens a panel: on a desktop a dialog, on a phone the existing `Sheet`. The panel shows the section icon, the page name, three headed lists ("What it is for", "How to use it", "How it helps you") and a link "Open the full guide" to the page's Guides entry.
4. Style for every theme with tokens. Under the Cadence theme it follows the Day ink rules: white, black type, 4px corners, a 3px black rule above each heading, the underline for the link, no shadow except the dialog's.
5. Remove `PageHint` from the two pages that use it if its points now live in the panel; otherwise leave it.
6. Tests:
   - every navigable view has an entry or is in `UNGUIDED` (the existing test, kept);
   - every entry has a `why`, two to four `how` and one to three `helps`, each point at least 12 characters and no point a copy of another field (the `pickleballAcademy.test.ts` pattern);
   - `PageHelp` renders on Today and on one Body page, opens, shows all three headings, and closes with Escape.
7. The a11y gate opens sheets only for rows with `opensSheet`; check `scripts/a11y-axe.mjs` `scanSheets` and make sure the new dialog is scanned on at least one page per theme.

## Must

- One press to open, one press or Escape to close. Focus goes into the panel and back to the button.
- Points, not paragraphs (`CLAUDE.md`, "Writing content the UI renders").
- Words beside the icon. A shortened label still says its full name to a screen reader, with the visible words first (axe 2.5.3).
- 44px press targets. 4.5:1 text contrast in every theme.

## Must not

- No tour, no first-visit pop-up, no animation beyond the theme's.
- No new colours outside the tokens. No emoji.
- No change to the saved journal format.
- No card added to any page.

## Done when

- Every page with a guide entry shows "How this helps" beside its title, at 1440, 1024 and 390 wide.
- The panel opens and closes by mouse and by keyboard alone.
- `npx tsc -b`, `npx vitest run --dir src`, eslint, `npm run design` and `npm run contrast` exit 0.
- The guide entries match the screens: spot-check five pages against a screenshot and say which.
