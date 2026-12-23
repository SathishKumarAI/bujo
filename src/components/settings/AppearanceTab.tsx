import { useJournal } from '../../store'
import { useConfirm } from '../ConfirmDialog'
import { defaultSettings } from '../../lib/storage'
import type { Settings } from '../../lib/types'
import { AppearancePhone } from './AppearancePhone'

/**
 * How the app looks. Four bands and one reset, all of which write `settings`
 * and nothing else — this tab cannot touch journal data, which is why the
 * reset button can be a plain destructive without an export offer.
 */
/** The keys this tab owns. */
const APPEARANCE_KEYS = ['theme', 'accent', 'fontScale', 'zoom', 'paperMode', 'handwriting', 'reflectionPrompts', 'penaltyLevel', 'hideToday'] as const

/**
 * What "Reset appearance" writes: each key's value in `defaultSettings()`, so a
 * new journal and a reset one look the same (COD-705). It used to retype them
 * and drifted (mocha and paper off, while a new journal opens on cadence with
 * paper on). A key the defaults leave unset is written as undefined, which
 * every reader already treats as its default.
 */
function appearanceDefaults(): Partial<Settings> {
  const d = defaultSettings()
  return Object.fromEntries(APPEARANCE_KEYS.map((k) => [k, d[k]]))
}

export function AppearanceTab() {
  const confirm = useConfirm()
  const { setSettings } = useJournal()

  async function reset() {
    if (await confirm({
      title: 'Reset appearance to defaults?',
      description: 'Restores the theme, accent, text size, paper and dashboard toggles. Your journal data is untouched.',
      confirmLabel: 'Reset appearance', destructive: true,
    })) setSettings(appearanceDefaults())
  }

  // The same grouped rows on every device (`AppearancePhone.tsx`).
  return <AppearancePhone onReset={reset} />
}
