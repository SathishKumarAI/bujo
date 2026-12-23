import { CalendarBlank } from '@/components/icons'
import { useState, type ReactNode } from 'react'
import { useJournal } from '../../store'
import { notify } from '../../lib/notify'
import { todayISO } from '../../lib/date'
import { fetchWeather, getPosition, reverseGeocode } from '../../lib/weather'
import { Card, Input, Textarea } from '../ui'
import { Button } from '../ui/button'
import { ImageUpload } from '../ImageUpload'

/**
 * ABOUT THIS MONTH (round two, Plan: Month).
 *
 * OWNS: the month's place, goals and photo as three rows; a tap opens one row
 * to edit in place.
 * DOES NOT OWN: the calendar (`views/Monthly.tsx`).
 *
 * It was three cards, always in edit mode: a text box, a text area and an
 * upload, open whether or not you meant to change anything.
 */
type Row = 'where' | 'goals' | 'photo'

export function AboutMonth({ ym }: { ym: string }) {
  const { data, setMonthly, setWeather } = useJournal()
  const meta = data.monthly.find((m) => m.ym === ym)
  const [open, setOpen] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)

  async function autoFill() {
    setBusy(true)
    try {
      const pos = await getPosition()
      const [w, city] = await Promise.all([
        fetchWeather(pos.latitude, pos.longitude),
        reverseGeocode(pos.latitude, pos.longitude).catch(() => ''),
      ])
      setWeather(todayISO(), w)
      if (city) setMonthly(ym, { location: city })
    } catch {
      notify.error('No weather', 'Location permission was denied, or you are offline.')
    } finally {
      setBusy(false)
    }
  }

  const row = (key: Row, label: string, value: ReactNode, editor: ReactNode) => (
    <li key={key} className="py-1">
      {open === key ? (
        <div className="space-y-2 py-2">
          {editor}
          <Button size="lg" onClick={() => setOpen(null)}>Done</Button>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(key)} className="flex min-h-11 w-full items-start justify-between gap-4 py-2 text-left text-body">
          <span className="shrink-0 font-medium text-fg-1"><span className="sr-only">Edit </span>{label}</span>
          {value}
        </button>
      )}
    </li>
  )
  const add = (what: string) => <span className="font-medium text-sec-text">{what}</span>

  return (
    <Card icon={CalendarBlank} title="About this month" hideInfo>
      <ul className="divide-y divide-line">
        {row('where', 'Where', meta?.location ? <span className="min-w-0 text-right text-fg-2">{meta.location}</span> : add('Add a place'), (
          <>
            <label className="block text-label text-fg-2">Where you were this month
              <Input autoFocus value={meta?.location ?? ''} onChange={(e) => setMonthly(ym, { location: e.target.value })} className="mt-1" />
            </label>
            {data.settings.weatherEnabled && (
              <Button size="lg" onClick={autoFill}>{busy ? 'Finding you' : 'Use my location'}</Button>
            )}
          </>
        ))}
        {row('goals', 'Goals', meta?.goals ? <span className="min-w-0 whitespace-pre-line text-right text-fg-2">{meta.goals}</span> : add('Add goals'), (
          <label className="block text-label text-fg-2">What matters this month
            <Textarea autoFocus rows={3} value={meta?.goals ?? ''} onChange={(e) => setMonthly(ym, { goals: e.target.value })} className="mt-1" />
          </label>
        ))}
        {row('photo', 'Photo', meta?.photo
          ? <span className="flex min-w-0 flex-col items-end gap-1"><img src={meta.photo} alt={meta.photoCaption || 'Photo of the month'} className="h-16 w-24 rounded-control object-cover" />{meta.photoCaption && <span className="text-label text-fg-2">{meta.photoCaption}</span>}</span>
          : add('Add a photo'), (
          <>
            <ImageUpload value={meta?.photo} onChange={(photo) => setMonthly(ym, { photo })} label="Upload photo" />
            <label className="block text-label text-fg-2">Caption
              <Input value={meta?.photoCaption ?? ''} onChange={(e) => setMonthly(ym, { photoCaption: e.target.value })} className="mt-1" />
            </label>
          </>
        ))}
      </ul>
    </Card>
  )
}
