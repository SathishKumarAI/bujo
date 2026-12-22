# Account

| Change | File |
|---|---|
| The Account tab rows: your name and face, Google sign in, who, status, sign out | `AccountPhoneCells.tsx` |
| The session, its phase and the sign in and sign out actions | `useAccountSession.ts` |
| The local name and the faces a local account can pick (`EMOJI`) | `useLocalProfile.ts` |
| The passphrase cloud sync (Vercel Blob through `/api/sync`) | `CloudSyncCard.tsx` |
| What protects the journal, and where it does not | `SecurityCard.tsx` |
| Where to go when the app does not do what you need (the issue tracker) | `ProjectLinks.tsx` |

## What this folder owns

Owns the account and sync surfaces that Settings draws. Does not own the
Settings tabs that hold them (`../settings/`), the Supabase client
(`../../lib/supabase.ts`) or the sync arithmetic (`../../lib/`).

`AccountPhoneCells.tsx` is the only sign-in surface:
`lib/auth.contract.test.ts` counts its callers.
