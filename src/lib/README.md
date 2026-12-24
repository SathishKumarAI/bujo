# lib

Pure logic, data and storage. Grouped by concern; a row with several files
names the one to open first.

| Change | File |
|---|---|
| **Data model and storage** | |
| A record's type, any field on the journal | `types.ts` |
| Load, save, migrate, ids | `storage.ts` |
| Merge on sync: union by id, list maps | `conflict.ts` |
| Every record a capture can write, as a key and a fingerprint | `recordKeys.ts` |
| Photos in IndexedDB; downscale an image | `imageStore.ts`, `image.ts` |
| Passcode encryption (Web Crypto) | `crypto.ts` |
| Erase this device, and report what went | `wipe.ts` |
| CSV exports; .ics import and export | `csv.ts`, `ics.ts` |
| The demo journal (seeded, deterministic); demo clips | `demo.ts`, `demoClips.ts` |
| A sticky UI value; a capped list | `useStickyState.ts`, `useCappedList.ts` |
| **Account and sync** | |
| Supabase identity and the journal row | `supabase.ts` |
| The signed-in user; account sync state and its words | `authUser.ts`, `accountStatus.ts`, `account.ts`, `accountSync.ts` |
| The sign-in return that never came back | `authReturn.ts` |
| Passphrase cloud sync (`/api/sync`) and where the passphrase lives | `bujocloud.ts`, `syncSecret.ts` |
| Own-cloud folder, Google Drive, GitHub Gist, self-host PostgREST | `fscloud.ts`, `gdrive.ts`, `github.ts`, `serverSync.ts` |
| When Today asks for a backup | `backupNudge.ts` |
| A new build on the first load (service worker) | `swUpdate.ts` |
| **App shell and URL** | |
| Deep links: which view, which day | `deepLink.ts` |
| Which Today surface opens; which seven days a strip shows | `surface.ts`, `dayStrip.ts` |
| Events Search or add fires to open a panel | `panelEvents.ts` |
| A guide arrival (`?guide=1`); hotkeys; focus trap | `useGuideArrival.ts`, `useHotkeys.ts`, `useFocusTrap.ts` |
| One primary button per screen | `onePrimary.ts` |
| Toast vocabulary | `notify.ts` |
| **Capture and search** | |
| The one parser for typed, tapped and spoken input | `capture.ts` (Web Speech types in `speech.ts`) |
| Where a capture lands | `captureLanding.ts` |
| What a search finds; completion and duplicates | `journalSearch.ts`, `suggest.ts` |
| Smart defaults; reflection prompts | `recommend.ts`, `prompts.ts` |
| Contact enrichment, consent only; input validation | `enrich.ts`, `validate.ts` |
| **Dates, units, words** | |
| Local ISO days, recurrence, calendar pace | `date.ts`, `recurrence.ts`, `pace.ts` |
| Distance units; effort words; plain phone words | `units.ts`, `effort.ts`, `plain.ts` |
| Line breaking CSS cannot do; animated count | `typography.ts`, `countUp.ts` |
| Glossary of abbreviations | `glossary.ts` |
| **Theme and colour** | |
| Theme list; palette for inline styles (`cat`, `onAccent`) | `themes.ts`, `colors.ts` |
| A chart, bar or ring in the page's section color (`cat('sec')`, `'sec-mid'`, `'sec-soft'`; never `'mauve'` for the accent) | `colors.ts` `SECTION_COLORS`, same values as `styles/sections.css` |
| `cn()` and the size tokens it must know | `cn.ts` |
| **Today, habits, plan** | |
| Entry bullets; time-of-day groups; timeline groups | `bullets.ts`, `timeofday.ts`, `timeline.ts` |
| When a habit is due; its stats, intensity and row chips | `schedule.ts`, `habitStats.ts`, `habitIntensity.ts`, `habitRowChips.ts` |
| Streak milestones, check-in times, correlations, coverage | `milestones.ts`, `checkin.ts`, `correlations.ts`, `coverage.ts` |
| Daily targets and day counts for charts | `stats.ts`, `viz.ts` |
| Achievements; penalties; the coach's prompts | `achievements.ts`, `penalties.ts`, `coach.ts` |
| Challenges; goal pace; fasting; weather | `challenges.ts`, `goals.ts`, `fasting.ts`, `weather.ts` |
| Insights: what it shows, the overview sentences, mood patterns, Training and Tasks arithmetic | `insightsFilter.ts`, `insightsWeek.ts`, `moodPatterns.ts`, `insightsBodyTasks.ts` |
| Insights Habits: Steady / Okay / Low, one consistency score, the grid's four steps | `insightsHabits.ts` (mood split: `correlations.ts` `moodImpactSplit`) |
| Insights Records: which months Browse by month lists | `insightsRecords.ts` |
| **Training** | |
| Muscles by exercise name; wger client and ids | `fitness.ts`, `exerciseMuscles.ts`, `muscleMap.ts`, `muscles.ts`, `wger.ts` |
| Lift cues; the rep over time; rest between sets; hold seconds | `exerciseInfo.ts`, `movement.ts`, `rest.ts`, `holdTime.ts` |
| The How to do it card: which lines show, the approval rule, the safety line | `howTo.ts` (lines and `d()` in `howToLine.ts`) |
| A new or approved How to do it line (drafts; approve with a name and a date) | `howToDraftsHome.ts`, `howToDraftsGym.ts`; the list to read is `docs/exercise-drafts.md` |
| Built-in programs; the trainer plan; a session handoff to Strength | `programs.ts`, `trainerPlan.ts`, `pendingSession.ts` |
| Cardio review; training load; one training history | `fitnessReview.ts`, `trainingLoad.ts`, `trainingHistory.ts` |
| Home workout: movements, library, manual, programming, progress, sets | `homeExerciseData.ts`, `homeExercises.ts`, `homeManual.ts`, `homeProgramming.ts`, `homeProgress.ts`, `homeSets.ts` |
| Pull-up formats and progressions | `pullups.ts` |
| Pickleball: totals, academy, plan, safety, practice ticks, coaching week, coach sessions | `pickleball.ts`, `pickleballAcademy.ts`, `pickleballPlan.ts`, `pickleballSafety.ts`, `practiceLog.ts`, `coachingWeek.ts`, `coachSessions.ts` |
| Video and search links built from a name | `video.ts` |
| Timer cheer lines | `cheer.ts` |
| **Food** | |
| Food database; your usual foods; recipes | `foods.ts`, `usualFoods.ts`, `recipes.ts` |
| Nutrition review and series | `nutritionReview.ts`, `nutritionSeries.ts` |
| **Cycle** | |
| Derivations over `data.cycle`; ovulation | `cycleInsights.ts`, `ovulation.ts` |
| Review rail groups; feelings; patterns | `cycleCards.ts`, `cycleFeelings.ts`, `cyclePatterns.ts` |
| Guide, help strings, manual; whether data may leave | `cycleGuide.ts`, `cycleHelp.ts`, `cycleManual.ts`, `cyclePrivacy.ts` |
| **Recovery** | |
| Streak analytics; lapses; urges and coping | `streak.ts`, `lapse.ts`, `urge.ts`, `frequentUrges.ts`, `coping.ts` |
| Review cards; feedback ledger; the top sentence | `recoveryCards.ts`, `recoveryFeedback.ts`, `recoveryStep.ts` |
| Units per addiction; discreet mode | `addictionUnits.ts`, `discreet.ts` |
| **Mind** | |
| Focus totals, the one timer, its runner, the phone draft, rail groups | `focus.ts`, `focusTimer.ts`, `useFocusTimerRunner.ts`, `focusDraft.ts`, `focusCards.ts` |
| Mindset principles and practice; the daily cards | `mindset.ts`, `mindsetLibraryMore.ts`, `mindsetPractice.ts`, `mindsetDaily/` |
| Reading shelves; typing goal | `reading.ts`, `typing.ts` |
| The Guide catalogue; the Guides shelf | `guide.ts`, `guides.ts` |
| Apple Health import | `health/` |

## What this folder owns

Owns arithmetic, content and storage. Nothing here draws: there is no
`.tsx` outside the tests. Does not own journal state (`../store.tsx`) or any page.
