import { useRef, useState } from 'react'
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
 * Placed by `PageHeader` (desktop, words "How this helps") and `PhoneTopBar`
 * (`compact`: the word "Help", its full name said after it for a screen
 * reader). Nothing opens on its own and nothing takes height until pressed.
 */
export function PageHelp({ view, onNavigate, compact = false }: {
  view: ViewId
  onNavigate: (id: ViewId) => void
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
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
  const link = (
    <a
      href={hrefFor('guides', undefined, { topic: page })}
      onClick={(e) => { e.preventDefault(); setOpen(false); openView(onNavigate, 'guides', { topic: page }) }}
      className="page-help-link inline-flex min-h-11 items-center font-semibold text-fg-1 underline underline-offset-4"
    >
      Open the full guide
    </a>
  )

  return (
    <>
      <button
        ref={button}
        type="button"
        data-page-help=""
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`page-help-btn inline-flex min-h-11 shrink-0 items-center rounded-control font-semibold ${compact ? 'gap-1 px-2 text-label' : 'gap-2 px-3 text-body'}`}
      >
        <Icon as={Info} size="sm" />
        {compact ? <span>Help<span className="sr-only">, how this page helps</span></span> : <span>How this helps</span>}
      </button>
      {phone ? (
        <Sheet open={open} onOpenChange={setOpen} title={title} icon={icon}>{body}<div className="mt-2">{link}</div></Sheet>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            showCloseButton={false}
            // Radix gives focus back to a `DialogTrigger`; this button is not
            // one (it is drawn in two bars), so hand it back by hand.
            onCloseAutoFocus={(e) => { e.preventDefault(); button.current?.focus() }}
            className="page-help-panel max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          >
            <DialogTitle className="flex items-center gap-2 text-title font-bold text-fg-1">{icon}{title}</DialogTitle>
            {body}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {link}
              <button type="button" onClick={() => setOpen(false)}
                className="page-help-close min-h-11 rounded-control border border-line-strong px-4 font-semibold text-fg-1">
                Close
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
