import { useState } from 'react'
import { SignIn } from '@/components/icons'
import { Cell, Cells, FieldCell } from '../ui/cells'
import { Sheet } from '../ui/sheet'

/**
 * Email and password sign-in for the self-host stack (VITE_AUTH_PASSWORD=1).
 *
 * OWNS: the two fields and the button. DOES NOT OWN: the call, which is
 * `useAccountSession().login`, and the account itself, which is made by
 * `scripts/selfhost-create-user.mjs` (there is no sign-up here, by design).
 * The only file allowed a credential `autoComplete`: see `auth.contract.test.ts`.
 * The password stays in this component's state until the call returns, then is cleared.
 */
export function PasswordSignInSheet({ open, onOpenChange, busy, onLogin }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  busy: boolean
  onLogin: (email: string, password: string) => Promise<boolean>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const ready = email.trim() !== '' && password !== '' && !busy

  async function submit() {
    if (!ready) return
    const ok = await onLogin(email.trim(), password)
    setPassword('')
    if (ok) onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Sign in" description="The account on your own server">
      <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="flex flex-col gap-4">
        <Cells>
          <FieldCell label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" />
          <FieldCell label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Cells>
        <Cells>
          <Cell icon={SignIn} tone="blue" title={busy ? 'Signing in…' : 'Sign in'} chevron={false} onPress={ready ? () => void submit() : undefined} />
        </Cells>
        {/* Enter submits from either field; the visible button above does the same. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Sheet>
  )
}
