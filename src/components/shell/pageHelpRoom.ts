import type { ViewId } from './viewChrome'

/**
 * Day pages whose phone bar has no room for the 44px "How this works" icon
 * (Task 14): the day pill (`.bar-days`) does not shrink, so the page name
 * gives up the width. Measured at 390 with the icon in the bar: Pickleball 84
 * of 86px, Home workout 84 of 129px, Challenges 84 of 98px; every other view
 * keeps its whole name. On these three the help stays the first row of the
 * title's page sheet (`SectionSheet`), as #674 had it everywhere.
 * `scripts/page-help-names.mjs` fails if a name in the bar is cut, so a page
 * that needs to join this list says so.
 *
 * Its own file so `PageHelp.tsx` exports only components (fast refresh).
 */
export const PHONE_NO_ROOM: ViewId[] = ['pickleball', 'homeworkout', 'challenges']
