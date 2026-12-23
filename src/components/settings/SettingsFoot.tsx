import { useState } from 'react'
import { ArrowClockwise, ArrowCounterClockwise, Question } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { Button } from '../ui/button'
import { FeedbackButton } from '../feedback/FeedbackButton'
import { notify } from '../../lib/notify'
import { useJournal } from '../../store'
import { useNav } from '../shell/nav'

/**
 * The foot of Settings: Undo, Redo, Help and guide, Share app and Send
 * feedback (round two redesign, "Share app, Send feedback, Move, Settings,
 * foot of the page"; sub-screen review, "Top bar", 2026-12-22).
 *
 * Owns only these buttons. On a desktop it is their only home: the corner
 * account menu (`shell/AccountMenu.tsx`) is gone, and its suggestions are
 * Today's Next up. The phone ☰ sheet (`shell/PhoneMenu.tsx`) keeps its own
 * Undo, Redo and Help rows. Ctrl+Z and Ctrl+Y still undo and redo anywhere
 * (`store.tsx`).
 */
export function SettingsFoot() {
  const [feedback, setFeedback] = useState(false)
  const { undo, redo, canUndo, canRedo } = useJournal()
  const navigate = useNav()
  function share() {
    navigator.clipboard
      ?.writeText(window.location.origin)
      .then(() => notify.success('Link copied', 'Share it with anyone. It carries none of your data.'))
      .catch(() => notify.error('Could not copy the link'))
  }
  return (
    <footer className="mt-8 flex flex-wrap gap-3 border-t border-line pt-5">
      <Button variant="secondary" className="min-h-11" disabled={!canUndo} onClick={undo}>
        <Icon as={ArrowCounterClockwise} size="sm" /> Undo
      </Button>
      <Button variant="secondary" className="min-h-11" disabled={!canRedo} onClick={redo}>
        <Icon as={ArrowClockwise} size="sm" /> Redo
      </Button>
      <Button variant="secondary" className="min-h-11" onClick={() => navigate('help')}>
        <Icon as={Question} size="sm" /> Help and guide
      </Button>
      <Button variant="secondary" className="min-h-11" onClick={share}>Share app</Button>
      <Button variant="secondary" className="min-h-11" onClick={() => setFeedback(true)}>Send feedback</Button>
      <FeedbackButton open={feedback} onOpenChange={setFeedback} />
    </footer>
  )
}
