import { useState } from 'react'
import { useJournal } from '../store'
import { useNav } from '../components/shell/nav'
import { PageHeaderSlot } from '../components/shell/PageHeaderSlot'
import { lastTrainView } from '../components/shell/training'
import { TrainCard, TrainGrid } from '../components/page/TrainCard'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui'
import { VIEW_CHROME, type ViewId } from '../components/shell/viewChrome'
import { openView, readDeepLink } from '../lib/deepLink'
import { GUIDE, asPoints } from '../lib/guide'
import { guideFor, guidesFor, rememberChapter, searchGuides, todaysGuides, type Guide } from '../lib/guides'

/**
 * GUIDES (round two redesign, 8.6): every guide and library in the app on
 * one searchable shelf.
 *
 * Owns: the search, the tiles, and the "help with this page" card. Does NOT
 * own any guide: a tile opens the guide where it lives, at its chapter
 * (`lib/guides.ts` says how), so every manual still has one copy.
 *
 * `?topic=<view>` ("Help with this page" in the account menu) leads with that
 * page: its help in points (`VIEW_CHROME.help` and `lib/guide.ts`, never
 * restated here) and its guide first on the shelf. After it come the guides
 * for today's planned workout (a Program day, a Pull-ups day), each tile
 * saying which day in words (`todaysGuides`). A leading guide with
 * `chapters` (Pull-ups) lists them beside the shelf, each opened directly.
 */
export function Guides() {
  const { data } = useJournal()
  const nav = useNav()
  const [query, setQuery] = useState('')
  const [topic] = useState<ViewId | null>(() => {
    const t = readDeepLink().topic
    return t && t in VIEW_CHROME ? (t as ViewId) : null
  })
  const all = guidesFor({ cycle: data.settings.cycleTrackerEnabled, nofap: data.settings.nofapEnabled, focused: (data.settings.layout ?? 'focused') === 'focused' })
  const lead = guideFor(topic)
  /* "For today": today's planned workout's guides come next, after the page
     that asked for help (`todaysGuides`). */
  const forToday = todaysGuides(data.settings.programDone ?? [], all)
  const why = new Map(forToday.map((x) => [x.guide, x.why]))
  const first = [...(lead ? [lead] : []), ...forToday.map((x) => x.guide).filter((g) => g !== lead)]
  const shelf = searchGuides([...first, ...all.filter((g) => !first.includes(g))], query)
  const help = topic ? GUIDE.find((c) => c.view === topic) : undefined

  const open = (g: Guide) => {
    rememberChapter(g.sticky)
    openView(nav, g.view, g.guide ? { guide: '1' } : {})
  }

  return (
    <>
      <PageHeaderSlot
        status="Everything to read, in one place."
        action={<Button className="min-h-11" onClick={() => nav(lastTrainView())}>Back to training</Button>}
      />
      <TrainGrid
        main={
          <TrainCard title="Find a guide" right={`${shelf.length} of ${all.length}`}>
            <label className="block text-body font-semibold text-fg-1">Search
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Dink, dead hang, warm-up" className="mt-2 min-h-12 font-normal" />
            </label>
            {shelf.length === 0 ? (
              <p className="mt-4 text-body text-fg-2">No guide mentions “{query}”. Try one word.</p>
            ) : (
              <ul aria-label="Guides" className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                {shelf.map((g) => (
                  <li key={g.id} className="min-w-0">
                    <button type="button" onClick={() => open(g)}
                      className="flex min-h-28 w-full flex-col justify-between gap-4 rounded-card bg-sec-soft p-4 text-left text-sec-text transition-shadow hover:shadow-raise">
                      <span className="text-heading font-bold">
                        {g.title}
                        {g === lead && <span className="sr-only">, for this page</span>}
                      </span>
                      <span className="text-body">{g.blurb}</span>
                      {why.has(g) && <span className="text-body font-semibold">{why.get(g)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </TrainCard>
        }
        aside={help && (<>
          {lead?.chapters && (
            /* Every chapter one click from here, so the page's "Open guides"
               (Pull-ups) is two steps from any of them. */
            <TrainCard title={`${lead.title} chapters`}>
              <ul className="flex flex-col">
                {lead.chapters.map((c) => (
                  <li key={c.value}>
                    <button type="button" onClick={() => open({ ...lead, sticky: lead.sticky && { key: lead.sticky.key, value: c.value } })}
                      className="inline-flex min-h-11 items-center text-body font-semibold text-sec-text hover:underline">
                      {c.label}
                    </button>
                  </li>
                ))}
              </ul>
            </TrainCard>
          )}
          <TrainCard title={`Help with ${help.navLabel}`}>
            <ul className="space-y-2 text-body text-fg-2">
              {[...asPoints(help.what), ...help.how].map((p) => (
                <li key={p} className="flex gap-2"><span aria-hidden className="text-sec-text">·</span><span className="min-w-0">{p}</span></li>
              ))}
            </ul>
            <button type="button" onClick={() => nav(topic!)}
              className="mt-3 inline-flex min-h-11 items-center text-body font-semibold text-sec-text hover:underline">
              Back to {help.navLabel}
            </button>
          </TrainCard>
        </>)}
      />
    </>
  )
}
