# `collections/`: the Collections page's cards

Composed by `views/Collections.tsx` (round two, 2026-12-22). Entry rendering
is `components/EntryRow.tsx`, shared with the journal: an entry must not look
like a different object depending on which page found it.

| Change | File |
|---|---|
| Your lists: collection, Inbox and People tiles, tag chips, the New collection form | `ListTiles.tsx` |
| A list opened in place: one collection, the inbox, one tag | `ListPanels.tsx` |
| Coming up (was Future log), Memories (drawn once one exists) | `ListPanels.tsx` |
| Friends and birthdays, the one Add a person form | `People.tsx` |
| Which list is open, the header line and New collection | `views/Collections.tsx` |

## Decisions worth keeping

- **One open list at a time, under the cards** (round two). Trade-off kept
  on purpose: a list's contents are scanned by `npm run a11y` only when the
  gate opens its tile (`aria-expanded`, which `openFolds()` clicks).
- **`People.tsx` absorbed `components/FriendsCard.tsx`**, which had one call
  site and existed only because the page was made of cards. Friends and
  birthdays are two cells of one band because they are one subject; the
  dedupe rule (friend record wins over a manual birthday for the same
  person+date) lives there, next to the list it protects.
- **The Index band renders even when empty.** Hiding it until something existed
  meant a new journal never learned that collections or tags were a thing.
- **The tag row scrolls, never wraps** — same rule as Mindset's filters.
