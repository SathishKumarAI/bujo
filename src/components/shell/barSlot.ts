import { useSyncExternalStore } from 'react'

/**
 * GAPS IN THE SHELL'S BARS, as somewhere a page can draw.
 *
 * OWNS: one element per bar that the bar leaves empty, and telling the page
 * when it appears or goes. A bar is the page's sibling, not its parent, so a
 * context cannot reach; a ref store can.
 * DOES NOT OWN: what is drawn there — the page portals in when the slot
 * exists and draws inline when it does not (component tests, which render a
 * page without the shell).
 *
 * - `barSlot`: the phone bar's gap between title and Quick add (COD-537);
 *   `DayStrip` draws its day pill there.
 * - `headerSlot`: the desktop colored `PageHeader`'s status line and main
 *   line (round two: "where things stand"), and `headerActionSlot` its one
 *   action ("the next action"), now at the right of the same row. Pages use
 *   `PageHeaderSlot` (`shell/PageHeaderSlot.tsx`), never this directly.
 * - `headerTitle`: a page's own title for the h1, in place of `VIEW_CHROME`'s
 *   static one (Today's full date). Also set through `PageHeaderSlot`.
 */
function slotStore<T = HTMLElement>() {
  let slot: T | null = null
  const subs = new Set<() => void>()
  const set = (el: T | null) => {
    slot = el
    subs.forEach((f) => f())
  }
  const subscribe = (f: () => void) => {
    subs.add(f)
    return () => { subs.delete(f) }
  }
  const use = () => useSyncExternalStore(subscribe, () => slot, () => null)
  return [set, use] as const
}

export const [setBarSlot, useBarSlot] = slotStore()
export const [setHeaderSlot, useHeaderSlot] = slotStore()
// The header's one action, at the right of the same row since 2026-12-22.
export const [setHeaderActionSlot, useHeaderActionSlot] = slotStore()
export const [setHeaderTitle, useHeaderTitle] = slotStore<string>()
