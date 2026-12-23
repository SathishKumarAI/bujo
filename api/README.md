# api

Vercel functions. Every `.ts` file here is deployed as one, unless its name
starts with `_` (tests and shared helpers).

| Change | File |
|---|---|
| Passphrase cloud sync: read, write, history, the 3 MB cap, write limits | `sync.ts` |
| Health providers: OAuth proxy, token calls, the Garmin owner passphrase | `health-token.ts` |
| In-app feedback to a GitHub issue: cleaning, caps, the limit | `feedback.ts` |
| Attempt limits and backoff, kept in the Blob store | `_limit.ts` |
| Tests, one per function | `_sync.test.ts`, `_health-token.test.ts`, `_feedback.test.ts` |

A limit number lives with its caller and says why a real person never
reaches it. `_limit.ts` owns only the counting.
