import { useJournal } from '../../store'
import { Card, Input } from '../../components/ui'
import { Field } from '../../components/fields/Field'
import { ImageUpload } from '../../components/ImageUpload'
import { promptForDay } from '../../lib/prompts'
import { useDevice } from '../../components/shell/device'

/**
 * ONE LINE · the day's prompt as the label, saved as you type.
 *
 * Owns: the day's memory text and photo, and its gratitude line. The textarea
 * IS the memory (`memories[date].text`); it used to append to it on blur
 * beside a second "Memory of the day" field editing the same text, which was
 * one record drawn twice. The store coalesces keystrokes (`mem:${date}`), so
 * typing is one undo step.
 *
 * Gratitude and the photo are offered once the first line is written (brief,
 * Today), and always shown when either already holds something, so nothing
 * recorded is ever hidden.
 */
export function OneLineCard({ date }: { date: string }) {
  const { data, setGratitude, setMemory } = useJournal()
  const gratitude = data.gratitude.find((g) => g.date === date)?.text ?? ''
  const memory = data.memories.find((m) => m.date === date)
  const more = !!(memory?.text || memory?.photo || gratitude)
  // Two rows on a phone, so the Notes tab is one screen at 390x844.
  const phone = useDevice() === 'mobile'

  return (
    <Card title="One line" hideInfo>
      <Field label={promptForDay(date)}>
        <textarea
          value={memory?.text ?? ''}
          onChange={(e) => setMemory(date, { text: e.target.value })}
          placeholder="A few honest lines"
          rows={phone ? 2 : 3}
          className="w-full rounded-control border border-line-strong bg-card px-3 py-2 text-body text-fg-1 placeholder:text-fg-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      </Field>
      {more && (
        <div className="collapse-in mt-3 flex flex-col gap-3 sm:mt-4 sm:gap-4">
          <Field label="Grateful for">
            <Input value={gratitude} onChange={(e) => setGratitude(date, e.target.value)} placeholder="One thing, however small" />
          </Field>
          <ImageUpload
            value={memory?.photo}
            onChange={(photo) => setMemory(date, { photo })}
            label="Add a photo of the day"
            className={memory?.photo ? 'taped' : ''}
          />
        </div>
      )}
    </Card>
  )
}
