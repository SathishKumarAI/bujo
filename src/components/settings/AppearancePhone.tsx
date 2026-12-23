import { ArrowsClockwise, Check } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useJournal } from '../../store'
import { Cells, ControlCell, ToggleCell } from '../ui/cells'
import { Seg } from '../ui/seg'
import { Button } from '../ui/button'
import { cat } from '../../lib/colors'
import { ACCENTS, THEMES, TODAY_CARDS } from '../../lib/themes'
import { SegRow } from './AccountPhone'

/**
 * SETTINGS › APPEARANCE ON A PHONE — the four desktop bands as iOS grouped
 * rows: a theme list with a check on the one in use, accents as 44px swatches,
 * short choices as one-tap segments, switches at the row's right.
 *
 * OWNS: the phone drawing. DOES NOT OWN: any write (each is the desktop's
 * `setSettings` call) or the reset (`onReset`, which still asks first and
 * names what it restores — `AppearanceTab.tsx`).
 *
 * A field added to `AppearanceTab` goes here too: same fields, second drawing.
 */
export function AppearancePhone({ onReset }: { onReset: () => void }) {
  const { data, setSettings } = useJournal()
  const s = data.settings
  const hidden = s.hideToday ?? []

  return (
    <>
      {/* Themes as small previews in a grid, System first (round two:
          "Previews in a grid, System first"). Each tile is its own name and
          ground, so the selected one says "In use" in words too. */}
      <Cells title="Theme">
        <div className="cell cell-stack">
          <div role="group" aria-label="Theme" className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            {[...THEMES].sort((x, y) => Number(y.value === 'system') - Number(x.value === 'system')).map((t) => {
              const active = (s.theme ?? 'mocha') === t.value
              return (
                <button key={t.value} type="button" aria-pressed={active} onClick={() => setSettings({ theme: t.value })}
                  className={`flex min-h-11 flex-col gap-2 rounded-control border p-2 text-left ${active ? 'border-sec-text ring-2 ring-sec-deep' : 'border-line'}`}>
                  <span className="flex h-8 w-full overflow-hidden rounded-control" aria-hidden>
                    {t.swatch.map((c, i) => <span key={i} className={i === 2 ? 'w-1/4' : 'flex-1'} style={{ background: c }} />)}
                  </span>
                  <span className="flex items-center gap-1 text-body font-medium text-fg-1">
                    {active && <Icon as={Check} size="sm" className="shrink-0" />}{t.label}
                  </span>
                  <span className="text-label text-fg-2">{active ? 'In use' : t.hint.split(' · ')[0]}</span>
                </button>
              )
            })}
          </div>
        </div>
        {/* Six accents: sky and lavender read as blue beside it, so they are
            no longer offered. A journal already on one keeps it, and sees it. */}
        <ControlCell label="Accent color">
          <div className="grid grid-cols-4 justify-items-center gap-2 sm:flex sm:gap-3">
            {(ACCENTS.includes(s.accent ?? 'mauve') ? ACCENTS : [...ACCENTS, s.accent!]).map((c) => {
              const active = (s.accent ?? 'mauve') === c
              return (
                <button key={c} type="button" onClick={() => setSettings({ accent: c })} aria-label={c.charAt(0).toUpperCase() + c.slice(1)} aria-pressed={active}
                  className="size-11 rounded-pill" style={{ background: cat(c), outline: active ? `2px solid ${cat('text')}` : 'none', outlineOffset: 2 }} />
              )
            })}
          </div>
        </ControlCell>
      </Cells>

      <Cells title="Shape & size">
        <SegRow label="Today layout" value={s.layout ?? 'focused'} onChange={(v) => setSettings({ layout: v })}
          options={[{ value: 'focused', label: 'Focused' }, { value: 'classic', label: 'Classic' }]} />
        <SegRow label="Text size" value={s.fontScale ?? 1} onChange={(v) => setSettings({ fontScale: v })}
          options={[{ value: 0.9, label: 'S' }, { value: 1, label: 'M' }, { value: 1.1, label: 'L' }, { value: 1.25, label: 'XL' }]} />
        {/* Zoom left the corner menu for Text size (round two). A journal that
            was zoomed there keeps its `zoom` and still renders with it, so
            the way back to 100% lives here, and only while it is needed. */}
        {(s.zoom ?? 1) !== 1 && (
          <ControlCell label="Page zoom" hint={`${Math.round((s.zoom ?? 1) * 100)}%, from the old corner menu`}>
            <Button variant="secondary" onClick={() => setSettings({ zoom: 1 })}>Reset to 100%</Button>
          </ControlCell>
        )}
      </Cells>

      <Cells title="Journal feel">
        <ToggleCell title="Dot-grid paper texture" on={s.paperMode} onChange={(v) => setSettings({ paperMode: v })} />
        <ToggleCell title="Handwriting font" on={s.handwriting} onChange={(v) => setSettings({ handwriting: v })} />
        <ToggleCell title="Daily reflection prompt" on={s.reflectionPrompts} onChange={(v) => setSettings({ reflectionPrompts: v })} />
        {/* Renamed (round two: "Make-up work: Light, Medium, Hard"); the
            stored values are unchanged. */}
        <ControlCell label="Make-up work" hint="How hard the drills for a missed day are">
          <Seg label="Make-up work" value={s.penaltyLevel ?? 'beginner'} onChange={(v) => { if (v) setSettings({ penaltyLevel: v }) }}
            options={[{ value: 'beginner', label: 'Light' }, { value: 'intermediate', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
        </ControlCell>
      </Cells>

      <Cells title="Today cards">
        {TODAY_CARDS.map(([key, label]) => (
          <ToggleCell key={key} title={label} on={!hidden.includes(key)}
            onChange={(v) => setSettings({ hideToday: v ? hidden.filter((k) => k !== key) : [...hidden, key] })} />
        ))}
      </Cells>

      {/* Destructive, so it is a row of its own and asks first (`onReset`). */}
      <div className="cells">
        <button type="button" className="cell cell-danger" onClick={onReset}>
          <Icon as={ArrowsClockwise} size="sm" /> Reset appearance to defaults
        </button>
      </div>
    </>
  )
}
