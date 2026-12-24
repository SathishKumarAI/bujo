import { useState, type FormEvent } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui'

/**
 * HIDE THIS PAGE · feature 5 of the Cycle brief's "Later" list.
 *
 * Owns: the "Hide this page" control and the plain cover drawn in place of
 * the page. Does not own whether the page is hidden (`settings.cycleHidden`,
 * read in `views/Cycle.tsx`) or the passcode (`checkPasscode` in `store.tsx`).
 *
 * The cover names nothing about cycles or fertility, in the page or in the
 * header title (`COVER_TITLE` in `shell/sections.ts`, which also renames the
 * page's tab in every menu). The app's passcode opens it again, so hiding
 * needs a passcode: without one the control says so and links to Settings.
 */

export function HidePage({ hasPasscode, onHide, onSetPasscode }: {
  hasPasscode: boolean
  onHide: () => void
  onSetPasscode: () => void
}) {
  if (hasPasscode) {
    return (
      <button type="button" onClick={onHide} className="inline-flex min-h-11 items-center font-bold text-sec-text underline underline-offset-4">
        Hide this page
      </button>
    )
  }
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-body text-fg-1">
      <span>Hiding this page needs a passcode.</span>
      <button type="button" onClick={onSetPasscode} className="inline-flex min-h-11 items-center font-bold text-sec-text underline underline-offset-4">
        Set a passcode in Settings
      </button>
    </p>
  )
}

export function CycleCover({ hasPasscode, check, onOpen }: {
  hasPasscode: boolean
  check: (pc: string) => boolean
  onOpen: () => void
}) {
  const [pc, setPc] = useState('')
  const [wrong, setWrong] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!hasPasscode || check(pc)) { onOpen(); return }
    setWrong(true)
    setPc('')
  }
  return (
    <section aria-labelledby="cover-title" className="max-w-[32rem] rounded-control border border-line bg-card p-5 sm:p-7">
      <h2 id="cover-title" className="text-title font-bold text-fg-1">Nothing to show</h2>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        {hasPasscode && (
          <>
            <label htmlFor="cover-passcode" className="text-body font-bold text-fg-1">Passcode</label>
            <Input id="cover-passcode" type="password" autoComplete="off" value={pc}
              onChange={(e) => { setPc(e.target.value); setWrong(false) }}
              aria-invalid={wrong || undefined} aria-describedby={wrong ? 'cover-wrong' : undefined}
              className="min-h-11 max-w-[16rem] text-body" />
          </>
        )}
        <Button type="submit" variant="primary" size="lg" className="self-start">Open</Button>
        <p id="cover-wrong" role="alert" className="min-h-6 text-body text-fg-1">{wrong ? 'That passcode did not open it.' : ''}</p>
      </form>
    </section>
  )
}
