# Cadence: update document for Claude Code

December 23, 2026. This is the only document you need. It replaces `CADENCE-DESIGN-BRIEF.md`, `CADENCE-PROMPT.md` and `CADENCE-FEATURES.md`. Read all of it before changing anything.

## The goal
A private journal that someone over fifty can use without help, that never loses an entry, and that gives credit once for anything logged once.

## Before you start
1. Make a full backup of the journal with the existing export, and commit the current code.
2. Test on a copy, never on the real journal. Opening the app at `localhost` instead of `127.0.0.1` gives a separate, empty journal.
3. Do one task at a time, in order. After each: run the tests, show a screenshot, and list the files changed.
4. If a task conflicts with how the code works, stop and say so. Suggest the smallest change that meets the "Done when" line.

## Already done: do not redo, do not break
- White page, black type, one ink that follows the weekday, set before first paint
- Day stamps on finished habits; limits show "Kept so far" with an empty circle
- Menus on the left with a short description under each
- Food search first on Nutrition, under "Add food"
- Location, effort and notes visible on Pickleball; strength and feelings visible on Recovery
- "All workouts" in the Train menu
- Backup reminder on Today after 30 days without a copy
- "Never miss twice" and skipping a day, inside each habit's edit screen

---

# Stage 1. Protect the journal

## Task 1. Stop open tabs erasing each other
**Problem, tested.** With two tabs open, marking Vitamins in one erased Vegetables and Exercise marked in the other. `save()` in `lib/storage.ts` writes the whole journal from that tab's memory, and no code listens for journal changes from other tabs.

**Change.**
- Listen for the browser's `storage` event on the journal key, including the encrypted one, and refresh the page's data.
- Keep a revision number with the journal. Before saving, compare it with the stored one. If the stored one is newer, merge, then save.
- Review `mergeJournals` in `lib/conflict.ts` and use it if it fits. Check that it handles removals: a habit unmarked in one tab must not come back.
- Never discard text someone is typing when a change arrives.
- If one item was changed in both places and cannot be merged, keep both and ask.

**Done when.** Automated tests cover habits, tasks, food and notes across two tabs, for adding, editing and removing. Nothing disappears, and both tabs match within a second.

## Task 2. Backups that look after themselves
**Change.**
- Remind after 14 days, not 30, once there are 50 or more entries. Do not remind until there are seven days with entries.
- Where the browser supports it, let the person choose a folder once and save a copy there weekly.
- After saving, read the copy back and confirm it opens. Say "Copy saved and checked".

**Done when.** A new journal shows no backup request on day one, and a damaged copy is reported as damaged.

---

# Stage 2. Log once, count everywhere

## Task 3. Let one entry fill the habit it belongs to
**Problem, tested.** A saved 45-minute pickleball session left the Exercise habit at "Tap when done".

**Change.**
- Any logged workout completes Exercise.
- Updating a page number in Reading completes Read.
- A 75 Hard item and its matching habit share one answer.
- The daily "Take vitamins" task and the Vitamins habit become one thing.
- The tile says why it is stamped: "Pickleball, 45 min".
- A stamp the person removes stays removed. Deleting the workout removes the stamp, unless it was stamped by hand.
- Each link can be switched off in the habit's settings.
- Offer once to apply this to past days. Never change them silently.

**Done when.** No day has a logged workout and an empty Exercise habit, unless the person removed the stamp or turned the link off.

---

# Stage 3. The first five minutes

## Task 4. Replace the welcome and the tour
**Problem.** The first question is about where to store files. The tour then teaches typing codes and mentions features by names that are not on screen.

**Change.**
- Open with one question: **"What do you want to keep track of?"** Offer Habits, Food, Exercise, Mood, Tasks and Reading as large choices. Show only what was picked.
- Keep "Explore with sample data" as a small link.
- Store on this device by default. Offer other storage after a week, in one line.
- Remove the four-step tour. Finish on Today with one habit ready to mark.
- Remove the purple and blue gradients and the star. Use the same white page as the rest of the app.
- Show "Ctrl+K" on Windows and "⌘K" on Mac.

**Done when.** Someone new marks their first habit within 60 seconds and has answered one question.

## Task 5. Show only what is used
Extend the switches that hide Cycle and the abstinence journal to every section. Hidden sections leave the menus, search and Today. Their data stays, and one switch brings them back.

**Done when.** With only Habits and Mood on, no other section appears in the menus, on Today or in search.

---

# Stage 4. Everyday use

## Task 6. Finish the day
**Change.** Add a "Finish the day" button on Today from 6 pm. It asks only for what is still blank, one large question at a time:
1. Habits not yet marked
2. Mood, stress and energy
3. Hours slept
4. One line about the day

Every question has "Skip", and skipping costs nothing. Finish by showing the day's stamps. No score and no celebration. The daily reminder opens this directly.

**Done when.** An ordinary evening takes under 60 seconds, with the mouse or with the keyboard alone.

## Task 7. Forgive a missed day in plain sight
**Change.**
- On a missed day, show "Skip this day" on the habit itself.
- Turn "Never miss twice" on for new habits. Explain it as: "One missed day will not break your streak." Leave existing habits as they are, and offer the change once.
- Turn "Make-up work" off by default for new journals.
- Leave Recovery out of this. That count stays literal.

**Done when.** A missed day can be skipped from Today in one press, and undone in one press.

## Task 8. An honest reminder
**Problem.** `ReminderBanner.tsx` checks the time from inside the page, so nothing arrives when Cadence is closed.

**Change.** Next to the switch, write "Works while Cadence is open". Offer "Add a daily reminder to my calendar" using the existing calendar export. Do not build push notifications yet; they need a server and a separate decision.

**Done when.** The calendar reminder arrives with Cadence closed.

---

# Stage 5. Words and loose ends

## Task 9. Plain words
Change what is on screen, not names in the code. Update the guide and search to match, and let search still find the old words.

| Now | Change to |
|---|---|
| Export JSON | Save a copy |
| Import JSON | Restore from a copy |
| Backup integrity, checksum | Check that my copy works |
| Push to cloud | Send to my other devices |
| Pull from cloud | Get from my other devices |
| Task migrated | Moved to next month |
| Command palette | Search |
| Private and local-first | Only on this device |
| HALT check | Hungry, angry, lonely or tired? |
| Hypertrophy | Build muscle |
| Tap to log a slip | I had some |

## Task 10. Fix what disagrees
- **Duplicate habits.** Offer to merge "Water" with "Water 2L" and "Caffeine" with "Coffee", keeping all history.
- **75 Hard.** It says a missed day restarts the streak, shows two missed days, and still says day 10 of 75, while Goals says 7 of 75. Ask me which rule to keep before changing it.
- **Repeated tasks.** "Get camp new food" exists four times. Carrying a task forward should move it, not copy it.
- **Consistency.** 46%, 60 of 100 and 81% appear on different pages. Use one definition everywhere and explain it in one line.
- **The guide.** `lib/guide.ts` says there is no checkbox and points to an add bar on Today. Rewrite it to match the app.
- **Unfinished connections.** Hide Oura, Garmin and Google Health until they work.

## Task 11. Check the design in the last corners
- One solid button per page. On Mind, keep "Mark practiced" solid and make "Watch a talk" an underlined link.
- On phones, workout routines use square corners and black rules like every other page.
- Every text box has a visible label, including the one that adds a habit.

---

# Later, only after the rest is in use
- **Try it for a week.** Turn an insight into one small change and compare two weeks. Say "went with", never "caused".
- **One page for the doctor.** A printable 90 days of sleep, mood and exercise. Leave out Recovery and Cycle unless the person adds them.

# Do not build
Friends, feeds, leaderboards, a chat coach, more trackers or more badges. This journal holds recovery and cycle data. Privacy is the product.

# Design rules to keep
- White background, `#1a1a1a` text, `#4f4f4c` secondary text. One ink per day, used only for the date, where you are, what to press and what is done.
- A black outline means type here. A grey outline means press this. An underline means go there. Solid ink is the main action.
- Sections start with a 3-pixel black rule. Corners are 4 pixels. No cards, gradients, glows, shadows or illustrations.
- Reading text is 18 pixels, small text 16. Contrast is at least 4.5 to 1. Press targets are at least 44 pixels.
- The stamp is the only decoration, and it is earned.
- Other themes must not change.

# Final check
- [ ] Two tabs, ten minutes of mixed use, nothing lost
- [ ] A copy saved, restored into an empty journal, and identical
- [ ] A logged workout stamps Exercise; removing the stamp sticks
- [ ] A new person marks a habit within 60 seconds
- [ ] All seven day colors, at 390, 768, 1280 and 1900 pixels wide and at 200% zoom
- [ ] The whole of Today and "Finish the day" works by keyboard
- [ ] No errors in the console, and every existing test still passes
- [ ] Someone over fifty logs a meal, a workout and a mood without asking a question

When everything is done, write a short summary: what changed, what you could not finish, and anything you think is wrong in this document.
