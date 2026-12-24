import type { ReactNode } from 'react'
import { ArrowSquareOut, CaretRight, type Icon as IconGlyph } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { cat, onAccent } from '../../lib/colors'
import { Switch } from './switch'

/**
 * An inset grouped list — iOS Settings' rows — for a phone.
 *
 * OWNS: the row anatomy (tinted icon tile · title over subtitle · trailing
 * value · chevron) and that a row with `onPress` is a real button. The look is
 * `styles/phone.css` (`.cells`, `.cell`).
 * DOES NOT OWN: what a row opens. Phone-only (COD-454).
 */
export function Cells({ title, aside, children }: { title?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      {title && (
        <div className="flex items-baseline justify-between px-1">
          <h2 className="cells-title text-heading font-semibold text-fg-1">{title}</h2>
          {aside && <span className="text-label text-fg-2">{aside}</span>}
        </div>
      )}
      <div className="cells">{children}</div>
    </section>
  )
}

export function Cell({ icon, tone = 'sec', lead, title, subtitle, trail, onPress, href, chevron = true, label, opensSheet }: {
  icon?: IconGlyph
  /** Palette name for the icon tile. */
  tone?: string
  /** Replaces the icon tile — a score badge, a check. */
  lead?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trail?: ReactNode
  onPress?: () => void
  /** An outside link (opens in a new tab): the row is the `<a>`, drawn with ↗. */
  href?: string
  chevron?: boolean
  /**
   * Words said BEFORE the row's visible text ("Edit session"), never instead
   * of it: an `aria-label` replacing the text fails WCAG 2.5.3
   * (`label-content-name-mismatch`, the trap in CLAUDE.md) — measured on the
   * first draft of the Recent rows, at all five themes.
   */
  label?: string
  /**
   * The row opens a `Sheet`: announced as `aria-haspopup="dialog"`, and the
   * hook `scripts/a11y-axe.mjs` clicks to scan the sheet (COD-573) — sheets
   * are portalled outside `#main`, so no fold pass ever reached them.
   */
  opensSheet?: boolean
}) {
  const body = (
    <>
      {label && <span className="sr-only">{label} </span>}
      {lead ?? (icon && (
        /* A SOLID tile with a light-or-dark glyph picked against it
           (`onAccent`), as iOS Settings draws them — the 13% wash with an
           accent glyph read as washed out at arm's length. */
        <span className="cell-tile" style={{ background: cat(tone), color: onAccent(cat(tone)) }}>
          <Icon as={icon} size="sm" />
        </span>
      ))}
      <span className="min-w-0 flex-1">
        {/* Wraps, never truncates: a cut subtitle hid who you played and
            where (Pickleball's Recent rows lost 97px of 327). COD-572. */}
        <span className="block text-body font-medium text-fg-1 [overflow-wrap:anywhere]">{title}</span>
        {subtitle && <span className="block text-label text-fg-2 [overflow-wrap:anywhere]">{subtitle}</span>}
      </span>
      {trail && <span className="shrink-0 text-body text-fg-2">{trail}</span>}
      {onPress && chevron && <Icon as={CaretRight} size="sm" className="shrink-0 text-fg-2" />}
      {href && <Icon as={ArrowSquareOut} size="sm" className="shrink-0 text-fg-2" />}
    </>
  )
  // A row is navigation, not prose: no underline (the base `a` rule) — the ↗ says link.
  if (href) return <a className="cell text-fg-1 no-underline" href={href} target="_blank" rel="noreferrer noopener">{body}</a>
  return onPress
    ? <button type="button" className="cell" aria-haspopup={opensSheet ? 'dialog' : undefined} onClick={onPress}>{body}</button>
    : <div className="cell">{body}</div>
}

/**
 * A text-field row: the label on the left, the field filling the right — iOS's
 * inline form row. `suggestions` are one-tap names under the field (the last
 * few you used), so a phone rarely needs its keyboard at all.
 */
export function FieldCell({ label, value, onChange, placeholder, type = 'text', inputMode, suggestions, list, autoComplete }: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: 'text' | 'number' | 'password' | 'url' | 'email'
  inputMode?: 'text' | 'numeric' | 'decimal'
  suggestions?: string[]
  /** A `<datalist>` id: every value ever used, in the field's own dropdown. */
  list?: string
  /** Only the sign-in sheet sets this (`auth.contract.test.ts` allows that one file). */
  autoComplete?: string
}) {
  const picks = (suggestions ?? []).filter((s) => s && s !== value).slice(0, 4)
  return (
    <div className="cell cell-stack gap-2">
      <label className="flex min-h-[2.25rem] items-center gap-3">
        <span className="w-[6.5rem] shrink-0 text-body text-fg-1">{label}</span>
        <input
          type={type}
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          list={list}
          autoComplete={autoComplete}
          className="cell-input"
        />
      </label>
      {picks.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pl-[7.25rem]" role="group" aria-label={`Recent ${label.toLowerCase()}`}>
          {picks.map((s) => (
            <button key={s} type="button" className="suggest" onClick={() => onChange(s)}>{s}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * An on/off row: the words on the left, an iOS-sized switch at the right edge.
 * The whole row is the `<label>`, so the 52px row is the tap target and the
 * switch takes its accessible name from the visible title. The switch's size
 * is `styles/phone-settings.css` (`.cell-switch`).
 */
export function ToggleCell({ title, subtitle, on, onChange, wanted }: {
  title: string
  subtitle?: ReactNode
  on: boolean
  onChange: (v: boolean) => void
  /** The switch a hidden page needs (Settings › What to track): ringed. */
  wanted?: boolean
}) {
  return (
    <label className={`cell cursor-pointer${wanted ? ' cell-wanted' : ''}`} data-wanted={wanted || undefined}>
      <span className="min-w-0 flex-1">
        <span className="block text-body text-fg-1">{title}</span>
        {subtitle && <span className="block text-label text-fg-2">{subtitle}</span>}
      </span>
      <Switch checked={on} onCheckedChange={onChange} className="cell-switch" />
    </label>
  )
}

/** A row holding a control under its label — a segmented choice, a set of toggles. */
export function ControlCell({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="cell cell-stack gap-2 py-3">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-body text-fg-1">{label}</span>
        {hint && <span className="text-label text-fg-2">{hint}</span>}
      </span>
      {children}
    </div>
  )
}
