import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { Page } from '../components/shell/Page'
import { readDeepLink } from '../lib/deepLink'
import type { ViewId } from '../components/shell/viewChrome'
import { AsPhone, useDevice } from '../components/shell/device'
import { useHeaderSlot } from '../components/shell/barSlot'
import {
  AccountTab, AppearanceTab, DataTab, SyncTab, SettingsFoot,
} from '../components/settings'

/**
 * SETTINGS · one section, one screen.
 *
 * This file was 969 lines: the tab shell, all panels, nine cards, three shared
 * primitives and five file-reader handlers, so editing one label meant opening
 * the file that also holds the passcode flow and the CSV exporter. Each panel
 * is its own module under `components/settings/` now and this is the shell.
 *
 * ── The layout, and the wrong turn before it ──────────────────────────────
 *
 * Asked for: *"fit everything in one page for one section"*, *"less
 * scrollable"*, *"don't waste the empty space"*.
 *
 * The attempt before this one put all four sections on screen at once, side by
 * side. It was a misreading and it looked it: four 328px columns at 1440,
 * every card narrower than the same card gets on a phone, and the actual ask —
 * one *section* fitting one *page* — delivered by none of it.
 *
 * What is here instead: the tab row comes back, so one section is on screen
 * and the page answers one question at a time; and that section is a fixed
 * height with `column-fill: auto`, so its cards pack into columns that fill
 * the screen before starting the next one. No vertical page scroll, and no
 * half-empty column — see `styles/section-screen.css` for why a grid and a
 * masonry both leave the hole that this does not.
 *
 * Measured at 1440×900, the section heights this has to fit into ~700px:
 * account **1.80 screens**, appearance **1.20**, sync **3.29**, data **2.24**
 * — at full width, two columns. Three columns of packed content is what brings
 * the first two under one screen; the folds on the two reference cards are
 * what brings Sync down. The per-section numbers after the change are in the
 * PR, and the ones that still exceed a screen scroll **sideways**, which is
 * deliberate.
 *
 * ── COD-232 is back, and this file is why ─────────────────────────────────
 *
 * `TabsContent` mounts only the open panel, so three of these four are absent
 * from the DOM — which is exactly the hole COD-232 describes: every space
 * number ever quoted for this view measured the Account tab, and `npm run
 * a11y` scanned whatever had mounted. The previous attempt closed it for free
 * by rendering all four; this one gives that back, deliberately, because a
 * readable page is worth more than a convenient gate.
 *
 * So the three `?tab=` entries in `scripts/a11y-axe.mjs` are restored in the
 * same commit that reintroduces the need for them. **Do not remove them again
 * without making every panel mount.**
 */

/** The four panel ids, and the only values `?tab=` accepts. */
const TABS = ['account', 'feel', 'sync', 'data']

/** Label per id, so the switcher and the scrollport's name cannot drift. */
const LABEL: Record<string, string> = {
  account: 'Account',
  feel: 'Appearance',
  sync: 'Sync and privacy',
  data: 'Data',
}

/** `turnOn`: a page whose switch is off was asked for (`App.tsx`). Settings
 *  opens on Account, where What to track names that switch. */
export function Settings({ turnOn }: { turnOn?: ViewId } = {}) {
  /**
   * `?view=settings&tab=sync` opens that section. Two reasons, and the second
   * is load-bearing: "Settings → Sync & privacy" becomes a link people can
   * send each other, and **a gate can reach a panel it could not reach by
   * clicking.**
   *
   * Validated against the list rather than trusted: a stale or hand-typed
   * `tab` must land on the default, not on an empty panel.
   */
  const [tab, setTab] = useState(() => {
    if (turnOn) return 'account'
    const wanted = readDeepLink().tab
    return wanted && TABS.includes(wanted) ? wanted : 'account'
  })

  // On a phone the four tabs are one scrolling strip (`.phone-strip`,
  // styles/phone.css) instead of wrapping to two rows — and a deep link to a
  // tab past the edge (`tab=data`) has to bring it into view. Rect maths on the
  // list only; `scrollIntoView` would scroll the page too.
  const phone = useDevice() === 'mobile'
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = listRef.current
    const a = list?.querySelector<HTMLElement>('[data-state="active"]')
    if (!phone || !list || !a) return
    const lr = list.getBoundingClientRect()
    const ar = a.getBoundingClientRect()
    if (ar.left < lr.left || ar.right > lr.right) list.scrollLeft += ar.left - lr.left - (lr.width - ar.width) / 2
  }, [phone, tab])

  // The desktop's tabs are pills in the colored header (round two redesign:
  // "turn the inner side menu into tabs"), the current one white. They are
  // portalled into `PageHeader`'s slot directly rather than through
  // `PageHeaderSlot`, which wraps its status in a `<p>` and a tab list is not
  // phrasing content. A phone keeps its one segmented row (`.seg`), inline.
  const slot = useHeaderSlot()
  const banner = !phone && !!slot
  const tabClass = (id: string) => phone
    ? ''
    : `banner-tab h-auto min-h-11 flex-none rounded-pill border-0 px-4 text-body font-medium shadow-none data-[state=active]:shadow-none ${tab === id ? 'banner-tab-on' : ''}`

  const list = (
    <TabsList
      ref={listRef}
      aria-label="Settings sections"
      // `h-auto` at the group-variant's own specificity: `tabsListVariants`
      // locks a horizontal list at 36px, and tailwind-merge keeps both, so a
      // wrapped row drew on top of the panel (the 390px collision, see git log).
      className={phone ? 'seg settings-tabs mb-4 w-full group-data-[orientation=horizontal]/tabs:h-auto' : 'flex h-auto flex-wrap justify-start gap-2 bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-auto'}
    >
      {/* "Account", not "Profile" (COD-297: one person, one noun). */}
      <TabsTrigger value="account" className={tabClass('account')}>Account</TabsTrigger>
      <TabsTrigger value="feel" className={tabClass('feel')}>Appearance</TabsTrigger>
      {/* Short on a phone, where the full name wrapped the row onto a third
          line; the full name is still announced. */}
      <TabsTrigger value="sync" className={tabClass('sync')} aria-label={phone ? 'Sync and privacy' : undefined}>{phone ? 'Sync' : 'Sync and privacy'}</TabsTrigger>
      <TabsTrigger value="data" className={tabClass('data')}>Data</TabsTrigger>
    </TabsList>
  )

  return (
    // `gap-0` and no page header of its own: `PageHeader` draws this page's
    // one h1 and, on a desktop, the tab row.
    <Page width="wide" className="gap-0 sm:gap-0">
      <Tabs value={tab} onValueChange={setTab}>
        {banner ? createPortal(list, slot) : list}

        {/* `key={tab}` remounts the wrapper on every switch, which replays the
            `page-enter` stagger: the switch is the one moment here where
            motion says "a different set of things". Reduced motion gets the
            instant swap (`bujo-rise` is inside `no-preference`). */}
        {/* `.settings-phone` scopes `styles/phone-settings.css`: the grouped
            rows on every device, packed into two balanced columns on a
            desktop (`.settings-cols`). */}
        <div key={tab} className={phone ? 'min-w-0 settings-phone' : 'min-w-0 settings-phone settings-cols'}>
          {/* `AsPhone`: each card already has a grouped-row drawing for a
              phone, and this makes every one of them choose it here. */}
          <AsPhone>
            <TabsContent value="account"><section aria-label={LABEL.account} className="settings-body"><AccountTab turnOn={turnOn} /></section></TabsContent>
            <TabsContent value="feel"><section aria-label={LABEL.feel} className="settings-body"><AppearanceTab /></section></TabsContent>
            <TabsContent value="sync"><section aria-label={LABEL.sync} className="settings-body"><SyncTab /></section></TabsContent>
            <TabsContent value="data"><section aria-label={LABEL.data} className="settings-body"><DataTab /></section></TabsContent>
          </AsPhone>
        </div>
        {/* Share app and Send feedback, from the retired account menu (brief:
            "Settings, foot of the page"), under every tab. */}
        <SettingsFoot />
      </Tabs>
    </Page>
  )
}
