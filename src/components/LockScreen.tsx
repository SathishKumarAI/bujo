import { Lock } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useState } from 'react'
import { Button } from './ui/button'

/** Full-screen passcode gate shown when the journal is encrypted. */
export function LockScreen({ onUnlock }: { onUnlock: (passcode: string) => Promise<void> }) {
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!passcode || busy) return
    setBusy(true)
    setError('')
    try {
      await onUnlock(passcode)
    } catch {
      setError('Wrong passcode. Try again.')
      setPasscode('')
    } finally {
      setBusy(false)
    }
  }

  // The page ground and theme tokens, like the welcome (`views/Welcome.tsx`):
  // no gradient and no raised card. A black outline is where you type.
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-4 py-10 text-fg-1">
      <form onSubmit={submit} className="border-t-[3px] border-fg-1 pt-5">
        <h1 className="flex items-center gap-2 font-display text-title font-medium">
          <Icon as={Lock} size="md" /> Journal locked
        </h1>
        {/* Task 11's pattern: a visible label under Cadence (`.field-label`),
            the aria-label and placeholder in the other themes. */}
        <div className="mt-4">
          <label htmlFor="lock-passcode" className="field-label">Passcode</label>
          <input
            id="lock-passcode"
            type="password"
            autoFocus
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Passcode"
            aria-label="Passcode"
            className="h-11 w-full rounded-control border border-fg-1 bg-transparent px-3 text-body text-fg-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        </div>
        {error && <p role="alert" className="mt-2 text-body text-red">{error}</p>}
        <Button type="submit" variant="primary" size="lg" disabled={busy || !passcode} className="mt-4 w-full">
          {busy ? 'Unlocking…' : 'Unlock'}
        </Button>
        <p className="mt-3 text-body text-fg-2">Your passcode never leaves this device. If you lose it, the journal cannot be recovered.</p>
      </form>
    </main>
  )
}
