import { useState } from 'react'
import { useJournal } from '../../store'
import { Card, Input, Textarea } from '../ui'
import { Button } from '../ui/button'
import { useConfirm } from '../ConfirmDialog'
import { notify } from '../../lib/notify'
import { todayISO } from '../../lib/date'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

/**
 * "Restart my streak" · the second of zone 2's two acts.
 *
 * The reason IS required here, unlike the urge logger one card up, and the
 * asymmetry is the point: an urge is logged mid-craving when a question is the
 * last thing you need, a reset is logged afterwards and the reason is the only
 * part of it that is any use later.
 *
 * It asks once, in plain words with the numbers, then offers Undo (sub-screen
 * review, Recovery item 4). `logRelapse` is one store step, so Undo is one
 * `undo()`. Not `destructive`: never red on this page, a reset is information.
 */
export function LogResetCard({ current, best, totalClean, bare = false }: {
  current: number; best: number; totalClean: number; bare?: boolean
}) {
  const { logRelapse, undo } = useJournal()
  const confirm = useConfirm()
  const [trigger, setTrigger] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')

  async function relapse() {
    if (!trigger.trim()) { setErr('Add the reason first. It is what makes the patterns useful later.'); return }
    if (!(await confirm({
      title: current > 0 ? `Restart your ${current}-day streak?` : 'Restart your streak?',
      description: `Your best (${days(Math.max(best, current))}) and total (${days(totalClean)}) are kept.`,
      confirmLabel: 'Restart',
    }))) return
    logRelapse({ date: todayISO(), trigger: trigger.trim(), note: note.trim() })
    setTrigger(''); setNote(''); setErr('')
    notify.undo('Streak restarted', undo)
  }

  const body = (<>
      <div className="space-y-3">
        <label className="block text-body text-fg-1">
          Reason <span className="text-fg-2">(needed)</span>
          <Input value={trigger} onChange={(e) => { setTrigger(e.target.value); if (err) setErr('') }} placeholder="What led to it? (required)" className="mt-1" />
        </label>
        <label className="block text-body text-fg-1">
          Reflection
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What will you do differently next time?" rows={4} className="mt-1" />
        </label>
        {/* Never red on this page (round two brief): a reset is information,
            not a failure. The error is said in words, next to the field. */}
        {err && <p role="alert" className="text-body font-semibold text-fg-1">{err}</p>}
        <Button variant="secondary" size="lg" onClick={relapse} className="w-full">Restart the counter</Button>
      </div>
</>)
  return bare ? body : (
    <Card hideInfo title="Restart my streak" subtitle="Reflect, learn, restart the counter">{body}    </Card>
  )
}
