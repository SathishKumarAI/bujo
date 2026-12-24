import { useRef, useState, type RefObject } from 'react'
import { Info } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { ENTRIES, guideViewFor } from '../../lib/guide'
import { hrefFor, openView } from '../../lib/deepLink'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog'
import { Sheet } from '../ui/sheet'
import { useDevice } from './device'
import { SECTIONS, sectionOf } from './sections'
import { VIEW_CHROME, type ViewId } from './viewChrome'

/**
 * "HOW THIS HELPS" · one press from any page to what it is for, how to use it
 * and what you get from it (`docs/prompts/page-help.md`).
 *
 * OWNS: the button beside the page title and the panel it opens (a dialog on a
 * desktop, the shared `Sheet` on a phone). Styled by `.page-help-*` in
 * `styles/sections.css`, and under the Cadence theme in
 * `styles/cadence-day-ink.css`.
 * DOES NOT OWN: any words. They are `lib/guide.ts` `ENTRIES`, the same entries
 * the Guides and Help pages draw, so there is one copy to keep true.
 *
 * Where it is drawn: on a desktop, `PageHeader` beside the title ("Help" on
 * the colored banner, where the row has no room for the long words). On a phone there is no
 * button: the page title's "all pages" sheet (`SectionSheet`) carries it as
 * its first row, so no phone page gains height (owner rule: the phone log is
 * one screen). Nothing opens on its own.
 */
export function PageHelp({ view, onNavigate, guideOn }: {
  view: ViewId
  onNavigate: (id: ViewId) => void
  guideOn?: boolean
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (!guideViewFor(view)) return null
  return (
    <>
      <button
        ref={button}
        type="button"
        data-page-help=""
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="page-help-btn inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-body font-semibold"
      >
        <Icon as={Info} size="sm" />
        {/* One of the two shows (`styles/sections.css`): the long words where
            the title row has room (Cadence), "Help" on the colored banner,
            its full name said after it (visible word first, axe 2.5.3). */}
        <span className="page-help-long">How this helps</span>
        <span className="page-help-short">Help<span className="sr-only">, how this page helps</span></span>
      </button>
      <PageHelpPanel view={view} open={open} onOpenChange={setOpen} onNavigate={onNavigate} returnTo={button} guideOn={guideOn} />
    </>
  )
}

/**
 * The panel alone: a dialog on a desktop, a `Sheet` on a phone. Opened by the
 * header button above, or by the first row of `SectionSheet` on a phone.
 */
export function PageHelpPanel({ view, open, onOpenChange, onNavigate, returnTo, guideOn = true }: {
  view: ViewId
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: (id: ViewId) => void
  /** Where focus goes on close. A `Sheet` remembers its opener by itself. */
  returnTo?: RefObject<HTMLElement | null>
  /** The full guide is the Guides page, which Exercise can switch off
   *  (`gates.shown('guides')`): no link to a page that is off. */
  guideOn?: boolean
}) {
  const phone = useDevice() === 'mobile'
  const page = guideViewFor(view)
  const entry = page && ENTRIES[page]
  if (!page || !entry) return null

  const title = VIEW_CHROME[page].title
  const SectionIcon = SECTIONS.find((s) => s.id === sectionOf(view))?.icon ?? Info
  const icon = <Icon as={SectionIcon} size="md" className="shrink-0" />

  const body = (
    <div className="page-help-body flex flex-col gap-3 text-body text-fg-1">
      <section>
        <h3 className="page-help-head">What it is for</h3>
        <DialogDescription className="text-body text-fg-1">{entry.why}</DialogDescription>
      </section>
      <section>
        <h3 className="page-help-head">How to use it</h3>
        <ol className="list-decimal space-y-1 pl-6">{entry.how.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <section>
        <h3 className="page-help-head">How it helps you</h3>
        <ul className="list-disc space-y-1 pl-6">{entry.helps.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
    </div>
  )
  const link = guideOn && (
    <a
      href={hrefFor('guides', undefined, { topic: page })}
      onClick={(e) => { e.preventDefault(); onOpenChange(false); openView(onNavigate, 'guides', { topic: page }) }}
      className="page-help-link inline-flex min-h-11 items-center font-semibold text-fg-1 underline underline-offset-4"
    >
      Open the full guide
    </a>
  )

  if (phone) return <Sheet open={open} onOpenChange={onOpenChange} title={title} icon={icon}>{body}{link && <div className="mt-2">{link}</div>}</Sheet>
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        // Radix gives focus back to a `DialogTrigger`; the opener is not one,
        // so hand it back by hand.
        onCloseAutoFocus={(e) => { if (returnTo?.current) { e.preventDefault(); returnTo.current.focus() } }}
        className="page-help-panel max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogTitle className="flex items-center gap-2 text-title font-bold text-fg-1">{icon}{title}</DialogTitle>
        {body}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {link}
          <button type="button" onClick={() => onOpenChange(false)}
            className="page-help-close min-h-11 rounded-control border border-line-strong px-4 font-semibold text-fg-1">
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
