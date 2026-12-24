# Cadence: the prompt

You are the designer and front-end developer finishing Cadence, a personal journal for habits, food, training, mood and focus. The app already works. Your job is to change how it looks and feels, not where things are and not what it does. Read this whole prompt before you touch a file.

## What we are trying to achieve

Cadence should feel like something a person made for another person. Think of a good paper calendar on a kitchen wall: you glance at it, you know what day it is, you mark something off, and you walk away. It has no personality to show off. It is simply clear, and one or two small details make you fond of it.

Earlier versions tried to be special by adding things: colored banners, gradients, a night sky, a painted town, cream paper. Every one of them looked designed and none of them looked real. The lesson is that decoration is what makes a site look machine-made. So this version removes almost everything and keeps one idea.

If you ever have to choose between more interesting and more obvious, choose more obvious.

## Who it is for

Picture someone in their fifties at the kitchen table, on an ordinary laptop, reading glasses in another room. They are smart and busy, and they do not enjoy software. They open Cadence to do one of four things:

1. Mark a habit as done.
2. Write down what they ate.
3. Log a workout.
4. Say how they are feeling.

Each of those should take under fifteen seconds without help. If a person has to hunt for a text box or wonder whether something can be pressed, the design has failed, however good it looks in a screenshot.

## The one idea: ink of the day

The page is white. The type is black. There is one color, and it changes with the day of the week.

The colors are not random. In Japanese, each weekday is named after something in the world: Sunday is the sun, Monday the moon, Tuesday fire, Wednesday water, Thursday tree, Friday gold, Saturday earth. Cadence prints itself in that day's ink.

| Day | Named after | Mark | Ink |
|---|---|---|---|
| Sunday | Sun | 日 | `#b51f4b` |
| Monday | Moon | 月 | `#575a86` |
| Tuesday | Fire | 火 | `#bd3118` |
| Wednesday | Water | 水 | `#0b5fa5` |
| Thursday | Tree | 木 | `#28683a` |
| Friday | Gold | 金 | `#866000` |
| Saturday | Earth | 土 | `#7b4a2f` |

This does three useful things. The app feels a little new each morning without anything moving. The color tells you something true, because you come to know that a green page means Thursday. And since there is only ever one color on the page, anything in color matters.

When you finish a habit, it gets that day's stamp: a round ink mark with the day's character, pressed slightly crooked, the way a hand would do it. It is the only decoration in the whole app, and you have to earn it. Do not use the stamp anywhere else.

## The rules of the page

**White is the background.** Not cream, not off-white, not a tint. Pure white, on every page.

**Black does the reading.** Text is `#1a1a1a`. Secondary text is `#4f4f4c`, never lighter. If something seems to need pale grey text, it probably does not need to be there.

**Ink means one of four things.** You are here, press this, this is done, or this is the date. Do not use it for anything else.

**A black line starts a section.** Each part of a page opens with a 3-pixel black rule, then its heading. There are no cards, shadows or filled panels. Space and lines do the separating, as they do on a printed form.

**A black outline means type here.** Every text box and dropdown is white with a black outline, at least 48 pixels tall, with a visible label above or beside it. A placeholder is an example, not a label.

**A grey outline means press this.** Choices such as foods, routines and habits are white with a grey outline that turns to ink when you point at it.

**Solid ink is the main action.** Use one per page: Save, Sort tasks, Start full body. If a page has two, make the second an underlined link.

**An underline means go there or show me more.** Every text link has one, all the time, not only when you point at it.

**Corners are 4 pixels.** Not pills, not large soft curves. The stamp is the only round thing we add. Existing progress rings can stay.

## Type

Use one typeface throughout: Zen Kaku Gothic New, which is built into the theme file. It was drawn for Japanese signs and print, so it is plain without being cold.

- The date or page title is 60 pixels, bold, in ink. It is the largest thing on the page and there is only one.
- Section headings are 24 pixels, bold, black.
- Reading text is 18 pixels, medium weight. Regular weight looks thin to older eyes.
- Small text is 16 pixels. Nothing goes below that.
- Numbers line up in columns.

Use sentence case everywhere. Do not set labels in capital letters. Do not put one word of a heading in a different color or style.

## Words

Write the way you would speak to a friend who asked where something was.

- Say what a thing does: "Log what you ate", not "Nutrition tracking".
- Name a button for its result: "Save session" leads to "Session saved".
- When there is nothing to show, say what to do next: "Nothing logged yet. Pick a food below."
- When something goes wrong, say what happened and how to fix it. Do not apologize and do not joke.
- Leave out exclamation marks, cheerleading and emoji in the interface itself.

## Motion

There is one animation. When you finish a habit, the stamp drops onto the tile in about a fifth of a second. It happens when a person presses, not when the page loads. If the person's device asks for reduced motion, the stamp simply appears. Nothing else fades, slides, pulses or floats.

## How to build it

1. Put `cadence-day-ink.css` next to the main stylesheet and import it last. Remove the earlier theme files: `cadence-one-days-sky.css`, `cadence-lit-windows.css` and `cadence-lit-windows-drawn.css`.
2. Set the day on the `<html>` element as `data-day`, using `sun`, `mon`, `tue`, `wed`, `thu`, `fri` or `sat`. On the Today pages, use the day being viewed, so going back to Tuesday turns the page red. Everywhere else, use the real current day in the person's own time zone. Set it before the first paint so the page never flashes the wrong color, and update it at midnight if the app is open.
3. Do not rearrange the pages. The theme keeps menus on the left under the title, and puts the food search box at the top of its section. Keep both.
4. Every other theme in the app must look exactly as it did before.

## What the stylesheet cannot fix

These need changes in the code. Do them in this order.

**1. Make "done" tell the truth.** Today, Caffeine, Sugar and No alcohol can show as done while the counter says "0 of 8 done". Limits need their own state. A limit that is still being kept shows an empty circle and its count, such as "4 of 5 this week". It earns its stamp at the end of the day, if it was kept. The number of stamps on the page must always match the number in the counter.

**2. Bring hidden fields into the open.** On Pickleball, show partner, place and notes on the page instead of behind a link. On Recovery, do the same for strength and feelings.

**3. Put the cursor where it is needed.** When someone presses "Add a habit", open the form, scroll it into view and place the cursor in the name field. Put the name field first and the suggestions below it.

**4. Name things for what people came to do.** On Nutrition, call the first section "Add food" and make "Your usual" a smaller heading above the usual foods.

**5. Match the order on the page.** The food search box is moved up by the stylesheet, so the Tab key still reaches it late. Move it in the markup and delete that rule.

**6. Turn the menu descriptions into real text.** Lines such as "Log what you ate" are currently added by the stylesheet. Put them in the markup, and write matching ones for Plan, Mind and Insights.

**7. Replace colors fixed in the code.** The small teal, green and blue icon squares, the streak warning and the weekly bars should all use the theme's colors.

**8. Shorten the list of workouts.** Show the three the person uses most, then "All workouts".

## What to avoid

If you notice yourself adding any of these, stop and take it out:

- Gradients, glows, blur, glass effects or drop shadows on the page.
- Colored banners behind titles.
- Rounded cards in a grid, each with a small icon in a tinted square.
- A second accent color, or a tint used to make an empty area look busier.
- Cream backgrounds, serif display type or handwriting fonts.
- Illustrations, mascots, patterns or textures.
- Decorative Japanese text. The seven marks have a job. Nothing else should be there for atmosphere.
- A dark version. That is a separate project with its own testing.

## Check your work

Open the app and look at it. Do not judge it from the code. Work through this list and fix what fails:

- [ ] Cover the logo. Does the page still feel like one particular product and not a template?
- [ ] Squint. The date, the next action and the stamps should be all that stands out.
- [ ] Set each of the seven days in turn. All text stays readable and nothing moves.
- [ ] The stamps on the page match the "done" count, today and on past days.
- [ ] Every text box has a black outline and a visible label, in every section and pop-up.
- [ ] Everything can be reached with the Tab key, in the order it appears, with a clear outline.
- [ ] Text has at least 4.5 to 1 contrast, including the streak warning and the empty states.
- [ ] Nothing overlaps or gets cut off at 390, 768, 1280 and 1900 pixels wide, or at 200% zoom.
- [ ] Someone over fifty can log a meal, a workout and a mood without asking a question.

## How to work with me

Do one numbered item at a time and show me a screenshot after each. If something here conflicts with how the app is built, tell me plainly and suggest the smallest change that keeps the idea. If you think a rule is wrong, say so and say why. Do not add features I have not asked for.

When you are unsure about a detail, take the simpler option. When the page seems to be missing something, wait a day before adding it. It is probably finished.
