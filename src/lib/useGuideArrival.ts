import { useEffect, useState } from 'react'
import { readDeepLink } from './deepLink'

/**
 * Did the person arrive here asking for this page's guide (`?guide=1`, set by
 * Guides and by History's questions)? Read once, on mount, so a fold the
 * person then closes stays closed. When `targetId` is given, the opened guide
 * is scrolled into view, since it sits under the page.
 */
export function useGuideArrival(targetId?: string): boolean {
  const [asked] = useState(() => readDeepLink().guide)
  useEffect(() => {
    if (!asked || !targetId) return
    const id = requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(id)
  }, [asked, targetId])
  return asked
}
