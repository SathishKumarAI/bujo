# 2026-12-23 to 12-24: Cadence task list, the Cycle page, device encryption

The owner asked to complete every task in `docs/handoff/Cadence-Task-List-for-Claude-Code.md`
(Tasks 1 to 14) and the Cycle brief (`docs/handoff/Cadence-Cycle-Page-for-Claude-Code.md`, Parts 1
to 5). All of it is merged, #670 to #702, plus device encryption in the last PR.

## What merged

| PR | What |
|---|---|
| #671, #680, #689, #692 | Two tabs no longer erase each other; erase in one tab freezes the others; one sealed write per tab; a late pull after unmount does nothing |
| #672, #675, #682, #669 | Security audit; self-host passwords and CSP; API limits and 8-character passcodes (DATA-3); erase revokes health access at the provider |
| #673 | Task 2: backups remind sooner, save weekly to a folder, check every copy |
| #677 | Task 3: one entry fills the habit it belongs to |
| #686 | Task 4: one question, then Today |
| #691 | Task 5: show only the sections you use |
| #688, #694 | Task 6: Finish the day asks only what is blank; the calendar reminder opens it |
| #687 | Task 7: Skip this day; new habits forgive one miss |
| #676, #681 | Task 8: an honest reminder, plus a daily calendar event |
| #674, #678 | Task 9: "How this helps" and plain words (old words still found by search) |
| #685, #690 | Task 10: what disagrees (duplicate habits, 75 Hard rule, repeated tasks, one consistency) |
| #683 | Task 11: one solid button per page, square routine cards, labels |
| #695 | Task 12: exercise tips match exact names (267 names, 171 with a tip) |
| #699 | Task 13: "How to do it" cards; 205 of 276 exercises; 642 draft lines wait for approval |
| #697 | Task 14: "How this works" side panel on every page |
| #698, #700 | COD-716 muscles and COD-717 poses by exact name |
| #696, #701 | Cycle Parts 1 to 5: ovulation as a range, the new page, caution first, compare, print for a doctor |
| #679 | Health Auto Export (iPhone) JSON import |
| #702 | `docs/` sorted into folders, 46 files moved, links fixed (41 to 31 broken, all old) |
| #703 | DATA-1, DATA-2, DATA-6: photos, health tokens and backups sealed under the passcode |
| #704 | Cycle temperature chart: test labels no longer overlap "Fertile days" |
| #705 | COD-719: after a passcode change, other open tabs stop writing |
| #706 | Cycle "Later" 4 to 6: period is late, hide this page, pads and tampons count |
| #707 | Cycle brief audit: every line measured; day words, doctor questions, caution focus, help text and printed cycles fixed |
| (this PR) | COD-722: `eslint .` has no warnings (the cloud push effect names `replaceAll`) |

## Cycle brief audit: what failed and was fixed

| Requirement | Was | Fix |
|---|---|---|
| My period never shows a fertility question | a pressed day listed temperature and mucus | `dayWords` takes the track |
| Questions for my doctor: remove | two questions added in one millisecond shared an id; Remove deleted both | ids from `storage.uid()` |
| Keyboard alone | focus fell to `<body>` after "I understand" | focus goes to "Read the full caution" |
| Help matches the page | named "Period" and "No period" buttons that are gone | `lib/guide.ts` rewritten |
| Print for my doctor: six cycles | the running cycle took a row, so five full cycles | running cycle plus six full cycles |
| Bleeding with one press, no scroll | fails at 200% zoom only (535px of 400) | open, COD-721 |

The full measured table is in `docs/pages/cycle.md`.

## Device encryption: the decision

| Question | Answer |
|---|---|
| What seals photos and tokens | One random AES-GCM data key, stored only wrapped by the passcode in `bujo:dk` (`lib/dataKey.ts`) |
| Why not re-seal everything on a change | A change then rewrites every photo; a closed tab mid-way leaves some under each passcode |
| What a change writes | `bujo:dk` = [old, new] wrap, then `bujo:enc` under the new passcode, then `bujo:dk` = [new] |
| Crash between any two writes | Old or new passcode opens everything (`dataKey.test.ts`, one stop per write) |
| A wrap left by a crash | The next unlock keeps only the wrap the typed passcode opened |
| Saved format | `bujo:enc` unchanged; `bujo:dk` is a new key; sealed values are `{"v":3,iv,data}` |
| If `bujo:dk` is lost | Sealed photos cannot be opened; the passcode card already says there is no recovery |

## Traps

- A subagent's report can arrive only in its output file. Read the last long assistant text, not
  only the last `SubagentHandback`: the handback here was a round old.
- Weekly muscle counts must use primary and secondary muscles. Primary-only changed 248 names and
  was reverted.
- After a parent PR squash-merges, rebase the child with `git rebase --onto origin/main <old-base>`.
- The Bash safety check blocks `rm "$VAR/..."`; use literal paths.

## Self-host local login (branch `feat/selfhost-local-login`)

Owner decision 2026-12-24: a login for the Docker stack, one person, no Google, no Supabase cloud.

| Part | What |
|---|---|
| `auth` service | `supabase/gotrue:v2.200.0`, pinned by digest, users in the `auth` schema of the same Postgres |
| Routing | `api-proxy` sends `/auth/v1/` to `auth` and `/rest/v1/` to PostgREST; CORS is set once in nginx |
| One user | Sign-up off, mail auto-confirm, no SMTP, account made by `scripts/selfhost-create-user.mjs` |
| Secrets | `scripts/selfhost-secrets.mjs` writes `.env`, refuses to replace one; `.env.example` has placeholders |
| App | `VITE_AUTH_PASSWORD=1` shows `PasswordSignInSheet` in Settings in place of Google |
| Schema | `journals` stays `text` id and owner; role `authenticated` is added beside `bujo_user`; the server stamps `updated_at` |

Found on the way:

- gotrue migration `20240612123726` grants to a role named `postgres`. This stack has none, so `03-auth.sh` makes an empty one. Without it the first boot of `auth` fails.
- The app had no password form. `auth.contract.test.ts` forbade a credential `autoComplete`; it now allows `PasswordSignInSheet.tsx` only.
- `.gitignore` ignored `.env.example`. A `!.env.example` line fixes it.
- Two sync paths write the self-host `journals` table: `lib/serverSync.ts` (pasted token) and the account path. Both need the same row rule, so the table kept its shape.
- PostgREST 12.2.3 has no shell and no `--ready` flag, so `api` has no healthcheck.

Run live on 2026-12-24 (images pulled with the owner's permission): every check passes; the measured table is in `docs/hosting/self-host-local-login.md`. Fixed on that run: the image build lacked `src-tauri/tauri.conf.json`, the web healthcheck asked `localhost` (`::1`), and an account could insert a row under another id (now a restrictive policy, `id = sub`).

## Owner decisions open

- Cycle: a medical review of the copy; which "Cycle details" items to keep.
- Phones: the Cycle calendar; Today step 3 ("press the arrows").
- Task 13: approve draft lines in `docs/exercise-drafts.md` (`d('text','Name','YYYY-MM-DD')`).
- Carried over: run `supabase/migrations/2026-12-23-update-policy-pins-id.sql`; set the self-host
  `POSTGRES_PASSWORD` and `AUTHENTICATOR_PASSWORD`; Q6 (Google keys stay off).

## Cloudflare, and the full menu (2026-12-24, #709, #711 and this PR)

The owner shares the Cloudflare site (`https://bujo.sathishkumar786-ml.workers.dev`) with a friend
on Chrome for Windows, who saw no full menu.

| Found | Fix |
|---|---|
| `npm run deploy:cf` died at its last step: wrangler is not a dependency | #711: `npx wrangler deploy` |
| A phone, or a desktop window under 768px or zoomed to 200%, showed four sections: Mind was off the phone (#466) | Mind is back in `PHONE_SECTIONS`; the a11y gate scans its pages on phones |
| Settings and Help sit behind an unlabelled ☰ | the button says "Menu" |
| A touch laptop under 1024px could get the phone layout | the rule needs `(hover: none) and (pointer: coarse)` |
| A browser older than Chrome 111, Safari 16.4 or Firefox 128 draws the menu broken, silently | `public/browser-check.js` shows a notice to update |

Measured in Chromium against the build: five tabs at 320px (64x63 each) and 390px, no clipped
text, no sideways scroll; a 912px touch laptop keeps the desktop top menu (six sections); the
notice shows only when `color-mix()` or container queries are missing.

Then every page at every setup: 34 views at 320, 390, 600, 820 (touch), 1024, 1280, 1366 and
1920. The sweep looked for a sideways scroll, a control off the screen with no scroll to reach it,
cut text in menus, buttons and headings, and a phone control under 24px.

| Found (all at 320px) | Fix |
|---|---|
| Settings: "Kilometers" 108px past the edge | `SegRow` wraps the control under its label |
| Focus: "25m", "45m", "1½h" cut (33px each) | the Minutes bar needs 13rem, or wraps under its label |
| Settings: the title cut to 72 of 84px by the new "Menu" word | the word hides under 360px; the name stays "Menu" |

Before: 2 of 272 page loads had a problem. After: 0 of 272, and no phone control under 24px.

