# Pickleball

| Change | File |
|---|---|
| The desktop log: format, games won and lost, minutes, Save session, and the "more" link | `LogCard.tsx` |
| The phone's one-screen log and its effort words | `QuickLog.tsx` |
| Every field a session has, on a desktop | `SessionFields.tsx` |
| Every field a session has, on a phone (a field goes in BOTH files) | `SessionFieldsPhone.tsx` |
| The session draft, `carryOver` from last time, and the draft to session translation | `sessionDraft.ts` |
| The five review-bar rows and the line each says (`PB_PANELS`, `panelsFor`) | `panels.ts` |
| Which review row is on screen, behind one bar | `Review.tsx` |
| Show a child only when its sub-section is selected | `Facet.tsx` |
| The seven trend charts and when each renders | `TrendCharts.tsx` |
| Recent form, win-rate forecast, milestones, session intensity | `FormCards.tsx` |
| Partner chemistry, venues, rivalry record, level matchup | `MatchupCards.tsx` |
| Win % by weekday, point differential, time on court, scoring, consistency | `SignalCards.tsx` |
| The competition panel: events, the DUPR trend, league results | `CompetitionPanel.tsx` |
| An event's draft, the same-day rating clash, the prep checklist | `competitionDraft.ts` |
| The phone page, its session sheet and its competition drawing | `phone/` |
| Today's drill card beside the log | `TodayDrill.tsx` |
| Which drill a date gets (shared with Coaching's "Today's focus") | `todaysDrill.ts` |

## What this folder owns

Owns the parts of the Pickleball page, desktop and phone. Does not own the
page wiring (`../../views/Pickleball.tsx`), the arithmetic (`../../lib/`) or
the drill library (`../../lib/pickleballAcademy.ts`). The drill tick writes
`settings.practiceLog`, the same key the coaching manual uses.
