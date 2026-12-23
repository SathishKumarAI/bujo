# src

| Change | File |
|---|---|
| A page (composition and its cross-card state) | `views/` |
| A part a page draws, or a shared primitive | `components/` |
| The page contract (three zones, rail, act column) | `components/page/` |
| The shell: header, navigation, sections | `components/shell/` |
| Arithmetic, storage, sync, content libraries | `lib/` |
| What you can log: the activity registry, sessions across sports | `domain/activities.ts`, `domain/sessions.ts` |
| The glossary terms | `data/glossary.json` |
| Tokens, themes and layout CSS | `styles/`, `index.css` |
| The vitest setup | `test/setup.ts` |
| Journal state, every write and undo | `store.tsx` (`JournalProvider`, `useJournal`) |
| Which view an id loads, lazily, and the first-run gate | `App.tsx` |
| Startup: the canonical URL, the OAuth return, the service worker reload | `main.tsx` |

## What this folder owns

Owns the whole app. `App.tsx`, `main.tsx` and `store.tsx` are the only
source files at this level; every other change goes in a subfolder.
