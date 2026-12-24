# Cadence: Cycle page for Claude Code

December 23, 2026. This file covers **the Cycle page only**. Do not change other pages. Open `Cycle-Page-Preview.html` in a browser first: it is a working example of what to build, with made-up data.

**What is in this file**

| Part | What it does |
|---|---|
| 1. Fix the fertile days | A calculation that is wrong when temperatures are missing. Do this first. |
| 2. The new page | What goes where, from top to bottom. |
| 3. Better views of the data | Compare cycles, temperature chart, a page for the doctor. |
| 4. Words, safety and checks | Text, privacy and how to know it is finished. |
| 5. Caution, colors and extra features | The "Before you use this page" notice, three colors with a meaning, and new features. |

---

# Part 1. Fix the fertile days first

**The problem.** In `lib/ovulation.ts`, `detectOvulation` names the last low temperature before the rise as the ovulation day, however many mornings are missing in between.

In the journal today: December 13 is the last usable low reading, there is none on the 14th or 15th, the 16th is flagged, and the 17th is high. The page therefore says December 13. But the ovulation test on December 15 says "peak", and the mucus on the 16th is egg white. The calendar marks December 8 to 13 as fertile and leaves out the days that were most likely fertile. `supportingSigns` ignores that test, because it only looks backward from the date already chosen.

**The change.**
1. Work out a **range**, not a day: from the last low reading to the day before the first high reading.
2. If there is a positive or peak test inside the range, drop the days before the test.
3. If the test and the temperatures point to different times, keep both, lower the confidence, and say they disagree.
4. Fertile days run from five days before the first possible day to one day after the last. The app's own guide already says "through the day after"; the calendar stops a day short.
5. If the range is longer than four days, do not claim ovulation was found. Say "Not enough temperatures to tell."
6. Use the same result in the calendar, the sentence, the chart and Insights.

**Expected result for the example above:** ovulation December 15 or 16, fertile days December 10 to 17.

**Tests.** No gaps; a gap of one, three and six days; a flagged reading; a peak test inside, before and after the range; no test; entries saved out of order. Someone medically qualified should review these rules before release.

---

# Part 2. The new page

**Why.** The page has 85 controls and is more than three screens tall. The extra questions are open by default. Calendar days use marks such as ∴, ≈ and ✦ that the key does not explain. Everyone is asked about fertility.

**From top to bottom**

1. **One sentence.** "Day 22. Your next period is likely between December 30 and January 1." Always a range, never one date. This replaces the four-part phase bar.
2. **"I am tracking": My period, Getting pregnant, or Changes near menopause.** One choice, remembered. New people start on My period.

| | My period | Getting pregnant | Changes near menopause |
|---|---|---|---|
| Bleeding, feelings | Yes | Yes | Yes, with hot flashes, night sweats, poor sleep and joint pain |
| Temperature, ovulation test | Hidden | Yes | Hidden |
| Fertile days | Hidden | Yes | Hidden |
| Next period estimate | Yes | Yes | No. Say that cycles often change at this stage |

Hidden questions keep their old answers. Nothing is deleted when the choice changes. People who already log temperatures or tests start on Getting pregnant, so nothing disappears for them.

3. **Today, on the left.** Arrows move between days.
   - "Are you bleeding today?" No, Spotting, Light, Medium, Heavy. One question replaces Period, Spotting and No period. Keep older entries that have no amount, and show them as "Bleeding".
   - "How do you feel?" Seven choices. "Fine" clears the others.
   - "Add more about this day" opens mucus, sex and a note. Closed by default. Keep mood, energy, cravings and the remaining symptoms there too, so no existing entry is lost.
   - "Short night, illness, alcohol or travel" sits beside the temperature, not at the bottom of the page.
   - Saves by itself and says so: "Saved for Wednesday, December 23."
4. **Calendar, on the right.** Five marks only: solid red is a period, a dashed red outline is an expected period, a dashed green line under the number is a fertile day, a purple dot is a day with a feeling, and a black outline is today. Remove all other symbols. Pressing a day shows what was written, in words, below the calendar.
5. **Temperature this cycle.** Only for Getting pregnant.
6. **Compare your cycles.**
7. **When to talk to a doctor.**

Remove "Learn more", its three number boxes and the "Cycle details" fold once everything useful in them has a place above. List anything left over and ask before deleting it.

---

# Part 3. Better views of the data

**Compare your cycles.** One row per cycle, lined up by day, newest first. Bar height shows spotting, light, medium or heavy. A purple dot marks the feeling chosen above the chart. Put the answer in a sentence first: "Headaches came between day 26 and day 28 in 3 of your last 3 full cycles."
- Only name a pattern when it appears in at least three full cycles and falls within seven days. Otherwise say "came at different times", or "Three full cycles are needed to see a pattern."
- Describe what happened. Do not say why, and do not diagnose.
- Show up to six cycles, with a button for more. Let a person leave a cycle out, for example after illness.
- Cycles longer than 30 days must fit. The preview stops at 30; the real one must not.

**Temperature this cycle.** One line, broken where readings are missing. Never join across a gap. Shade the fertile days, mark the test, and show flagged readings as hollow dots.

**Both charts.** Pointing at a day, pressing it or reaching it with the keyboard shows its details in words. Each has "Show as a table". Never use color alone.

**Print for my doctor.** One page: the last six cycles, their lengths, days and amount of bleeding, and feelings. Leave out sex and notes unless the person ticks a box to add them.

---

# Part 4. Words, safety and checks

**When someone presses Heavy**, show this under the question: "If you soak a pad or tampon every hour for more than two hours, call a doctor now."

**When to talk to a doctor**
- Your period lasts more than 7 days, or you pass clots the size of a quarter or larger.
- You bleed between periods or after sex.
- Your cycles keep running shorter than 21 days or longer than 35.
- You bleed at all after menopause.
- Pain stops you doing normal things.

Then: "These estimates are a guide, not medical advice. Do not use them as birth control."

**Privacy.** Everything stays on this device as it does now. No page name, reminder or printed file name mentions cycle or fertility unless the person chose it.

**Design.** Use the existing theme: white page, black rules, 4-pixel corners, the ink of the day. No pink, flowers, colored pill shapes or capital-letter headings.

**Done when**
- [ ] The Part 1 tests pass, and the example gives December 10 to 17
- [ ] Every existing entry is still there, checked by comparing an export from before and after
- [ ] Today's bleeding can be logged with one press, without scrolling
- [ ] No symbol on the calendar is missing from the key
- [ ] Someone tracking only their period never sees a fertility question
- [ ] No estimate is visible until the caution has been accepted
- [ ] Works at 390, 768, 1280 and 1900 pixels wide, at 200% zoom, and by keyboard alone
- [ ] All seven day colors were checked, and other pages look the same as before

**How to work.** Save a copy of the journal first. Do Part 1, show me the test results and wait. Then the caution notice in Part 5, then Parts 2 and 3, then the rest of Part 5, with a screenshot after each.

# Part 5. Caution, colors and extra features

## The caution notice
Show this in place of the page the first time someone opens Cycle. No estimate, calendar or question appears until they press the button.

> **Before you use this page**
> - This is a personal diary. It is not a medical device, and it does not replace a doctor.
> - The dates are guesses made from what you write down. They can be wrong.
> - **Do not use them to prevent pregnancy.**
> - No medical professional has checked these estimates yet.
> - If you are worried, in strong pain or bleeding heavily, contact a doctor. Do not wait for this page.
>
> You use this page at your own risk.
>
> **[ I understand ]**

After that, one line stays under the title: "**Estimates only.** Not medical advice. Do not use as birth control. Read the full caution."

- Save the date it was accepted and the version of the text. Ask again only if the text changes.
- Show the same line on the printed page and in Insights wherever an estimate appears.
- Remove "No medical professional has checked these estimates yet" only after a real review. Record who did it and when.
- The notice does not replace fixing Part 1. Do Part 1 first.

## Three colors, each with one meaning
| Color | Value | Meaning |
|---|---|---|
| Red | `#b4233f` | Bleeding |
| Green | `#00836b` | Fertile days, ovulation test, mucus |
| Purple | `#6d4bb5` | How you felt, and what helped |

- An answer takes the color of its question when pressed, and the same color is used on the calendar and in the charts.
- The ink of the day still marks the title, where you are, links and main buttons.
- Color never works alone: a period is solid, an expected period is dashed, fertile days are a line, feelings are a dot. On Tuesdays and Sundays the ink of the day is also red, so this matters.
- These colors are for this page only.

## Features to add
1. **Coming up.** A short list of what usually happens next: "December 27 to 29, headaches are likely." Use the same rule as Compare your cycles: three full cycles, within seven days. Hide it for Changes near menopause.
2. **What helped?** Appears only after a pain is chosen: Heat, Rest, A walk, Medicine, Nothing. Say how often something helped only after five tries. Never suggest a medicine or a dose.
3. **Questions for my doctor.** A simple list that can be added to, removed from, and printed with the summary.

## Later, in this order
4. **Period is late.** After the expected range has passed, change the sentence to "Your period is 3 days later than expected. This can happen." Offer to log it. Do not guess why.
5. **Hide this page.** One press covers it with a plain page. The app's passcode opens it again.
6. **Pads and tampons.** An optional count on heavy days, for the doctor's summary.
7. **Leave out a cycle.** For illness, a new medicine, or after a birth.

Do not add a pregnancy chance percentage, a partner view, or advice on food and sex. They promise more than this data can support, or share more than people expect.

# Where the ideas came from
- Track your period with Cycle Tracking, Apple: https://support.apple.com/120356
- Examining Menstrual Tracking, University of Washington, 2017: https://pmc.ncbi.nlm.nih.gov/articles/PMC5432133
- Reimagining the cycle, Uppsala University, 2023: https://www.frontiersin.org/articles/10.3389/fcomp.2023.1166210
- Fertility awareness, MyHealth Alberta: https://myhealth.alberta.ca/Health/tests-treatments/pages/conditions.aspx?Hwid=hw214032
- About heavy menstrual bleeding, CDC: https://cdc.gov/female-blood-disorders/about/heavy-menstrual-bleeding.html
- Heavy menstrual bleeding, Mayo Clinic: https://www.mayoclinic.org/diseases-conditions/menorrhagia/symptoms-causes/syc-20352829
