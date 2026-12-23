/**
 * The modifier key as this computer names it: "⌘" on a Mac, "Ctrl" on
 * Windows and Linux. One place, so every label that shows a shortcut agrees.
 * `userAgentData` first (Chromium), `navigator.platform` as the fallback.
 */
export function isMac(nav: Navigator | undefined = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  const p = (nav as Navigator & { userAgentData?: { platform?: string } } | undefined)?.userAgentData?.platform ?? nav?.platform ?? ''
  return /mac|iphone|ipad/i.test(p)
}

export const MOD = isMac() ? '⌘' : 'Ctrl'

/** The search shortcut as it is written on screen: "⌘K" or "Ctrl+K". */
export const SEARCH_KEY = isMac() ? '⌘K' : 'Ctrl+K'
