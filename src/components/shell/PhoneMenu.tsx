import { useState } from 'react'
import {
  ArrowClockwise, ArrowCounterClockwise, CheckCircle, Compass, Gear, Trash, X, Lightbulb, Question, UserCircle,
} from '@/components/icons'
import { Sheet } from '../ui/sheet'
import { Cell, Cells } from '../ui/cells'
import { Seg } from '../ui/seg'
import { useSampleData } from '../useSampleData'
import { useJournal } from '../../store'
import { useAuthUser } from '../../lib/authUser'
import { useAccountStatus } from '../../lib/accountStatus'
import { identityOf, phaseCopy } from '../../lib/account'
import { autoSyncEnabled } from '../../lib/syncSecret'
import { recommendations } from '../../lib/recommend'
import type { ViewId } from './viewChrome'

/**
 * The phone's ☰ sheet — `AccountMenu`'s contents as iOS grouped rows.
 *
 * OWNS: which of the account menu's items a phone gets, and their order.
 * DOES NOT OWN: the desktop. Its corner menu (`AccountMenu.tsx`) was removed
 * on 2026-12-22: suggestions went to Today's Next up, Undo, Redo and Help to
 * the foot of Settings (`settings/SettingsFoot.tsx`).
 *
 * Kept from the account menu: identity + sync line, Account & sync, Settings,
 * Help & guide, the suggestions (the badge's count), Undo/Redo. Share app,
 * Send feedback and Zoom moved to Settings (round two): the first two are the
 * foot of every Settings tab, zoom is Appearance, Text size, which also resets
 * a zoom synced from a desktop.
 * Two tabs (owner, 2026-10-29: "add them to notifications as tab in the
 * hamburger"): **Menu** is the above; **Notifications** holds what used to
 * sit ON the page — the sample-data notice with all three of its actions,
 * which on a phone was a 152px strip over every view — and the suggestions.
 * The ☰ badge counts exactly what this tab lists (`notificationCount`), and
 * the sheet opens on this tab whenever there is something in it.
 *
 * Dropped: Command palette (owner: "search is not required"; everything it
 * reaches is in the nav, this sheet or Settings) and the per-page help blurb
 * (owner: "help is not going to help"; Help & guide stays as the one door).
 */
export function PhoneMenu({ open, onOpenChange, onNavigate }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: (id: ViewId) => void
}) {
  const { data, undo, redo, canUndo, canRedo } = useJournal()
  const { user } = useAuthUser()
  const status = useAccountStatus()
  const who = identityOf(user)
  const profile = data.settings.profile
  const recs = recommendations(data)
  const sample = useSampleData()
  const count = recs.length + (sample.active ? 1 : 0)
  // null = "whichever tab is useful": Notifications if anything is in it.
  // Reset on close, so the next open asks the question again.
  const [picked, setPicked] = useState<'menu' | 'notes' | null>(null)
  const tab = picked ?? (count > 0 ? 'notes' : 'menu')
  const openChange = (o: boolean) => { if (!o) setPicked(null); onOpenChange(o) }
  const name = who?.name ?? profile?.name ?? 'No name set'
  const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  const syncLine = user
    ? sentence(phaseCopy(status.phase, status.lastSyncedAt).short)
    : autoSyncEnabled() ? 'Syncing with your passphrase' : 'This device only'

  const go = (id: ViewId) => { openChange(false); onNavigate(id) }
  const run = (fn: () => void) => () => { openChange(false); fn() }

  return (
      <Sheet open={open} onOpenChange={openChange} title="Menu">
        <div className="flex flex-col gap-5">
          <Seg
            label="Menu or notifications"
            value={tab}
            onChange={(v) => v && setPicked(v)}
            options={[
              { value: 'menu', label: 'Menu' },
              { value: 'notes', label: count > 0 ? `Notifications ${count}` : 'Notifications' },
            ]}
          />

          {tab === 'notes' && (<>
            {sample.demo && (
              <Cells title="Sample data">
                <Cell icon={Compass} tone="mauve" title="You’re exploring sample data" subtitle="Nothing here is yours yet" chevron={false} />
                <Cell icon={CheckCircle} tone="green" title="Keep this as mine" subtitle="Nothing is deleted" onPress={run(sample.keepAsMine)} chevron={false} />
                {/* Closes first: the confirm is its own dialog, and two stacked
                    sheets on a phone is one too many. */}
                <Cell icon={Trash} tone="red" title="Clear the demo" subtitle="Start from an empty journal" onPress={run(() => { void sample.clearDemo() })} chevron={false} />
                <Cell icon={UserCircle} tone="blue" title="Set up this journal" onPress={() => go('settings')} />
                {sample.active && <Cell icon={X} tone="overlay1" title="Dismiss this notice" subtitle="Clear the samples any time from Settings" onPress={sample.dismiss} chevron={false} />}
              </Cells>
            )}
            {recs.length > 0 && (
              <Cells title="Suggestions" aside={recs.length}>
                {recs.map((r) => (
                  <Cell
                    key={r.id}
                    icon={Lightbulb}
                    tone="yellow"
                    title={r.text}
                    subtitle={r.action?.label}
                    onPress={r.action ? () => go(r.action!.view) : undefined}
                  />
                ))}
              </Cells>
            )}
            {!sample.demo && recs.length === 0 && (
              <p className="px-1 py-6 text-center text-body text-fg-2">Nothing new.</p>
            )}
          </>)}

          {tab === 'menu' && (<>
          <Cells>
            <Cell
              icon={UserCircle}
              tone="blue"
              label={profile || who ? 'Account and sync,' : 'Set up this journal,'}
              title={name}
              subtitle={who?.email ?? syncLine}
              onPress={() => go('settings')}
            />
          </Cells>

          <Cells>
            <Cell icon={Gear} tone="overlay1" title="Settings" onPress={() => go('settings')} />
            <Cell icon={Question} tone="sapphire" title="Help & guide" onPress={() => go('help')} />
          </Cells>

          <Cells>
            <Cell icon={ArrowCounterClockwise} tone="peach" title="Undo" subtitle={canUndo ? undefined : 'Nothing to undo'} onPress={canUndo ? run(undo) : undefined} chevron={false} />
            <Cell icon={ArrowClockwise} tone="peach" title="Redo" subtitle={canRedo ? undefined : 'Nothing to redo'} onPress={canRedo ? run(redo) : undefined} chevron={false} />
          </Cells>
          </>)}
        </div>
      </Sheet>
  )
}
