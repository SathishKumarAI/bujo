/**
 * THE HEALTH OAUTH RETURN, caught at boot. Tiny on purpose: `main.tsx` runs
 * it before the first render, so it imports nothing and costs the first load
 * nothing. The rest of the flow (`connect.ts`) loads only when needed.
 *
 * OWNS: moving `?health=<id>&code=…&state=…` out of the address bar into
 * `sessionStorage`, so no other reader (Supabase's `detectSessionInUrl`, the
 * update reload in `main.tsx`) ever sees a code that is not theirs; and the
 * cheap "is there any health work to do" check.
 * DOES NOT OWN: checking `state` or exchanging the code (`connect.ts`).
 */
export const RETURN_KEY = 'bujo:health:return'
export const CONN_PREFIX = 'bujo:health:'

const RETURN_PARAMS = ['health', 'code', 'state', 'scope', 'error', 'error_description']

export function captureReturn(
  loc: Pick<Location, 'search' | 'pathname' | 'hash'> = location,
  hist: Pick<History, 'replaceState' | 'state'> = history,
) {
  const q = new URLSearchParams(loc.search)
  const id = q.get('health')
  // The registry check happens in `finishReturn`; here only the shape.
  if (!id || !/^[a-z][a-z-]{1,19}$/.test(id) || !(q.has('code') || q.has('error'))) return
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify({ id, code: q.get('code'), state: q.get('state'), error: q.get('error') }))
  } catch { /* storage blocked: the code is dropped, and Connect can be tried again */ }
  for (const k of RETURN_PARAMS) q.delete(k)
  const rest = q.toString()
  // Leading slashes collapsed, as `appPath()` in `deepLink.ts` (not imported:
  // this file imports nothing). "//?x" is another host and throws. COD-714.
  hist.replaceState(hist.state, '', `${loc.pathname.replace(/^\/+/, '/')}${rest ? `?${rest}` : ''}${loc.hash}`)
}

/** True when a return is waiting or any provider is connected. Reads keys only. */
export function hasHealthWork(): boolean {
  try {
    if (sessionStorage.getItem(RETURN_KEY)) return true
    for (let i = 0; i < localStorage.length; i++) {
      if (localStorage.key(i)?.startsWith(CONN_PREFIX)) return true
    }
  } catch { /* storage blocked */ }
  return false
}
