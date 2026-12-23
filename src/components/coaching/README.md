# Coaching

| Change | File |
|---|---|
| The 12-week plan on a desktop: the week tiles and the open week panel | `WeekPlan.tsx` |
| The 12-week program on a phone, as steps (no week on a phone) | `CoachingPhone.tsx` |
| The shot guide and the drill library on a phone, one row per item | `ManualPhone.tsx` |
| The "Did you practise this?" tick beside a drill or a shot | `PracticeTick.tsx` |
| The knee and safety chapter's drawing | `SafetyChapter.tsx` |

## What this folder owns

Owns the drawing of the Coaching page's parts. Does not own the page wiring
or the program state (`../../views/Coaching.tsx`), the content
(`../../lib/pickleballAcademy.ts`, `../../lib/pickleballSafety.ts`) or the
practice key and merge (`../../lib/practiceLog.ts`, `../../lib/conflict.ts`).
