# `shell/` — the frame every view renders inside

`App.tsx` picks a view; this directory draws everything around it. There is no
router: navigation is a `view` state plus a `?view=` parameter (`lib/deepLink`).

The header's individual controls live one level down in
[`topbar/`](./topbar/README.md) — start there for a nav change.

| Change | File |
|---|---|
| Which sections exist, which tabs they hold, what a gate hides | `sections.ts` |
| A page's title, subtitle, ⓘ help text, whether it has a date cursor | `viewChrome.ts` |
| Page frame, `<main>`, quick-add dialog, global hotkeys | `AppShell.tsx` |
| The desktop top bar (52px): Cadence, the Search or add field, the five sections and Settings | `SectionBar.tsx` |
| The desktop colored page header, one row of about 84px: title and status left, tabs and action right | `PageHeader.tsx` (colors: `.page-banner`, `.banner-tab` in `styles/sections.css`) |
| "How this works" and the panel it opens (Task 14): beside the title on a desktop, a panel at the right side; the icon beside the page name in the phone bar, a bottom sheet (on the three `PHONE_NO_ROOM` day pages, the first row of the title's all-pages sheet) | `PageHelp.tsx` (`PageHelp`, `PageHelpPanel`, `PHONE_NO_ROOM`), the bar in `PhoneTopBar.tsx`, the row in `SectionSheet.tsx`; gate: `scripts/page-help-names.mjs`; words: `lib/guide.ts` `ENTRIES`; look: `.page-help-*` in `styles/sections.css` and `cadence-day-ink.css` |
| Body's row of training buttons, the remembered choice, Body's landing | `training.ts` (data), `TrainRow.tsx` (drawing); a training tab is `train: true` in `sections.ts` |
| Which section color a page uses | `AppShell.tsx` sets `<html data-section>` from `sectionOf(view)` |
| The five section links, active treatment, where a section click lands | `SectionNav.tsx` (icon over label, 3px line under the selected one) |
| The two header rows and their order | `TopBar.tsx` (+ `topbar/`) |
| The PHONE header: ☰ · tab strip · Search or add; `TopBar` hands off to it on `useDevice() === 'mobile'` | `PhoneTopBar.tsx` (strip + 44px floor: `.phone-bar`, `.phone-strip` in `styles/phone.css`) |
| What the phone ☰ sheet holds | `PhoneMenu.tsx`. A desktop has no corner menu since 2026-12-22: the same rows are Settings (`settings/SettingsFoot.tsx`) and Today's Next up |
| The section’s tabs: pills in the page header (`banner`), a scrolling row on a phone | `SectionTabs.tsx` |
| The phone tab bar | `BottomNav.tsx` |
| When either bar hides on scroll | `useHideOnScroll.ts` |
| Publishing the header's height as `--header-h` | `useHeaderHeight.ts` |
| Column widths, the `read`/`wide` tiers, the optional right rail | `Page.tsx` |
| Responsive card grid inside a page | `CardGrid.tsx` |
| The shared day/month cursor and URL sync | `cursor.tsx` |
| `useNav()` — let a view switch views | `nav.tsx` |
| `useDevice()` — mobile vs desktop, by width *and* pointer | `device.tsx` |
| Account status, sign in/out | Settings, Account tab (`components/account/`); phone ☰ `PhoneMenu.tsx` |
| Year/month jump popover behind the date label | `DateJumpPicker.tsx` |

## Decisions worth keeping

- **The top bar replaced the rail (2026-12-22, round two redesign step 3).**
  `SideRail` is no longer rendered; the brief moves its sections to
  `SectionBar`, its tabs into the colored `PageHeader`, its focus timer to
  Mind, Focus, its sync pill to Settings and its streak to Insights. The
  boundary is CSS `md`, not `useDevice()`: a touch tablet at 768 to 1023px is
  "mobile" to `useDevice()`, and `PhoneTopBar` is `md:hidden`, so a device
  gate left that tablet with no navigation (measured at 800px, coarse
  pointer). The bullet below is the history it supersedes.

- **The rail is back, and it replaced the nav rows rather than joining them.**
  Desktop navigation is `SideRail` (sections + the section’s tabs, 208px,
  always open); phones get `PhoneTopBar` (☰, the tab strip, Search or add) plus `BottomNav`.
  PR #120 deleted a 240px rail that sat *above* a top bar and a detached tab
  row — three chrome layers answering one question — and with it the
  collapse, auto-hide, mobile drawer and scrim that existed only to win back
  the space the rail was spending. **None of that machinery comes back.** If
  the rail ever needs collapsing again, that is the signal it has grown into
  the thing #120 removed. Measured either side at 1512×950 on `?demo=1`:
  chrome before content **152px → 103px**, 17.2% → 11.7% of the viewport.
- **`sections.ts` is the single source of nav truth.** `MEMBERS`, `tabsOf`,
  `landingOf`, both nav bars and the command palette all derive from it. There
  is no second hand-written id list anywhere, and there should not be — the one
  that used to exist (`BottomNav`'s `PRIMARY`) failed silently when an id was
  retired.
- **`--header-h` is measured, never a constant.** The header sizes to its
  content, grows by the notch inset, and now shrinks when its first row folds.
  Three sticky bars park against it. Anything clearing the header reads the
  variable; `scroll-mt-24`-style literals have been wrong every time.
- **`<main>` uses `overflow-x: clip`, not `hidden`.** `hidden` on one axis
  forces the other to `auto`, which makes the element a scroll container — and
  a `position: sticky` child sticks to its nearest *scrolling* ancestor. That
  silently broke every sticky-under-the-header element in the app.
- **A view id must resolve.** `lib/deepLink`'s alias table is for pages that no
  longer exist. Aliasing a page that does exist makes it reachable in-app and
  broken by URL — a defect no click-through test can see. It has happened three
  times; the rule is written above the table.
- **Contexts are co-located with their hooks** (`cursor`, `device`, `nav`), each
  with an eslint-disable for `react-refresh/only-export-components`. That is
  deliberate and matches `Page.tsx`'s re-export of `useCursor`.
