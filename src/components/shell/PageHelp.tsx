import { useRef, useState, type RefObject } from 'react'
import { Info } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { ENTRIES, PRESS, guideViewFor } from '../../lib/guide'
import { hrefFor, openView } from '../../lib/deepLink'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog'
import { Sheet } from '../ui/sheet'
import { useDevice } from './device'
import { SECTIONS, sectionOf } from './sections'
import { VIEW_CHROME, type ViewId } from './viewChrome'

/** The button's words, said in full on a phone where only the icon shows. */
export const PAGE_HELP_LABEL = 'How this works'

/**
 * "HOW THIS WORKS" (Task 14) · one press from any page to what it is for, how
 * to use it and the words it uses.
 *
 * OWNS: the button beside the page title and the panel it opens: a panel at
 * the right side on a desktop, the shared bottom `Sheet` on a phone. Styled by
 * `.page-help-*` in `styles/sections.css`, and under the Cadence theme in
 * `styles/cadence-day-ink.css`.
 * DOES NOT OWN: any words. They are `lib/guide.ts` `ENTRIES`, the same entries
 * the Guides and Help pages draw, so there is one copy to keep true.
 *
 * Where it is drawn: on a desktop, `PageHeader` beside the title ("Help" on
 * the colored banner of the other themes, where the row has no room for the
 * words). On a phone, `PhoneTopBar` beside the title, the icon alone
 * (`iconOnly`), 44px, with "How this works" as its name; on the three pages in
 * `PHONE_NO_ROOM`, the first row of the title's page sheet. Nothing opens on
 * its own.
 */
export function PageHelp({ view, onNavigate, guideOn, iconOnly, covered }: {
  view: ViewId
  onNavigate: (id: ViewId) => void
  guideOn?: boolean
  /** The phone bar: the icon alone, its words as the accessible name. */
  iconOnly?: boolean
  /** `gates.covered`: a hidden Cycle page has no help, which would name it. */
  covered?: boolean
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (!guideViewFor(view) || (covered && view === 'cycle')) return null
  return (
    <>
      <button
        ref={button}
        type="button"
        data-page-help=""
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={iconOnly ? PAGE_HELP_LABEL : undefined}
        onClick={() => setOpen(true)}
        className={iconOnly
          ? 'page-help-btn page-help-icon inline-flex size-11 shrink-0 items-center justify-center rounded-control'
          : 'page-help-btn inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-body font-semibold'}
      >
        <Icon as={Info} size={iconOnly ? 'md' : 'sm'} />
        {!iconOnly && <>
          {/* One of the two shows (`styles/sections.css`): the words where the
              title row has room (Cadence), "Help" on the colored banner, its
              full name said after it (visible word first, axe 2.5.3). */}
          <span className="page-help-long">{PAGE_HELP_LABEL}</span>
          <span className="page-help-short">Help<span className="sr-only">, how this works</span></span>
        </>}
      </button>
      <PageHelpPanel view={view} open={open} onOpenChange={setOpen} onNavigate={onNavigate} returnTo={button} guideOn={guideOn} />
    </>
  )
}

/** A step with each named control in bold: the words to look for on the page. */
function Step({ text }: { text: string }) {
  return <>{text.split(PRESS).map((part, i) => (i % 2 ? <strong key={i} className="font-bold">{part}</strong> : part))}</>
}

/**
 * The panel alone: at the right side on a desktop, a `Sheet` on a phone. The
 * four sections, in the task's order: what the page is for, how to use it,
 * the words on it, and the link to the full guide.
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

  const link = guideOn && (
    <a
      href={hrefFor('guides', undefined, { topic: page })}
      onClick={(e) => { e.preventDefault(); onOpenChange(false); openView(onNavigate, 'guides', { topic: page }) }}
      className="page-help-link inline-flex min-h-11 items-center font-semibold text-fg-1 underline underline-offset-4"
    >
      Read the full guide
    </a>
  )
  const body = (
    <div className="page-help-body flex flex-col gap-3 text-body text-fg-1">
      <section>
        <h3 className="page-help-head">What this page is for</h3>
        <DialogDescription className="text-body text-fg-1">{entry.why}</DialogDescription>
      </section>
      <section>
        <h3 className="page-help-head">How to use it</h3>
        <ol className="list-decimal space-y-1 pl-6">{entry.how.map((t) => <li key={t}><Step text={t} /></li>)}</ol>
      </section>
      {entry.words?.length ? (
        <section>
          <h3 className="page-help-head">Words on this page</h3>
          <dl className="space-y-1">
            {entry.words.map(([w, means]) => (
              <div key={w}><dt className="inline font-bold">{w}:</dt> <dd className="inline">{means}</dd></div>
            ))}
          </dl>
        </section>
      ) : null}
      {link && <div className="page-help-foot">{link}</div>}
    </div>
  )

  if (phone) return <Sheet open={open} onOpenChange={onOpenChange} title={title} icon={icon}>{body}</Sheet>
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        // Radix gives focus back to a `DialogTrigger`; the opener is not one,
        // so hand it back by hand.
        onCloseAutoFocus={(e) => { if (returnTo?.current) { e.preventDefault(); returnTo.current.focus() } }}
        // At the right side, full height, so the page stays in view beside it.
        className="page-help-panel page-help-side top-0 right-0 left-auto flex h-dvh max-h-none w-[min(30rem,100%)] max-w-none translate-x-0 translate-y-0 flex-col gap-4 overflow-y-auto rounded-none border-y-0 border-r-0 sm:max-w-none"
      >
        <div className="flex items-start justify-between gap-3">
          <DialogTitle className="flex items-center gap-2 text-title font-bold text-fg-1">{icon}{title}</DialogTitle>
          <button type="button" onClick={() => onOpenChange(false)}
            className="page-help-close min-h-11 shrink-0 rounded-control border border-line-strong px-4 font-semibold text-fg-1">
            Close
          </button>
        </div>
        {body}
      </DialogContent>
    </Dialog>
  )
}
