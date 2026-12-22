import { useState } from 'react'
import { Button } from '../ui/button'
import { FeedbackButton } from '../feedback/FeedbackButton'
import { notify } from '../../lib/notify'

/**
 * The foot of Settings: Share app and Send feedback (round two redesign,
 * "Share app, Send feedback, Move, Settings, foot of the page").
 *
 * Owns only these two buttons. The account menu (`shell/AccountMenu.tsx`)
 * still carries the same two items until it is removed; both copy the same
 * link and open the same `FeedbackButton` dialog.
 */
export function SettingsFoot() {
  const [feedback, setFeedback] = useState(false)
  function share() {
    navigator.clipboard
      ?.writeText(window.location.origin)
      .then(() => notify.success('Link copied', 'Share it with anyone. It carries none of your data.'))
      .catch(() => notify.error('Could not copy the link'))
  }
  return (
    <footer className="mt-8 flex flex-wrap gap-3 border-t border-line pt-5">
      <Button variant="secondary" className="min-h-11" onClick={share}>Share app</Button>
      <Button variant="secondary" className="min-h-11" onClick={() => setFeedback(true)}>Send feedback</Button>
      <FeedbackButton open={feedback} onOpenChange={setFeedback} />
    </footer>
  )
}
