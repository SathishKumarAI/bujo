import { useMemo, useState } from 'react'
import { useGuideArrival } from '../lib/useGuideArrival'
import { toast } from 'sonner'
import { useJournal } from '../store'
import { Page } from '../components/shell/Page'
import { PrincipleHeader } from '../components/mindset/PrincipleHeader'
import { FocusSlots } from '../components/mindset/FocusSlots'
import { DailyCard } from '../components/mindset/DailyCard'
import { WherePractice } from '../components/mindset/WherePractice'
import { dailyCardFor } from '../lib/mindsetDaily'
import { PracticeBand } from '../components/mindset/PracticeBand'
import { LibraryBar } from '../components/mindset/LibraryBar'
import { LibraryList } from '../components/mindset/LibraryList'
import { MINDSET_LIBRARY, MINDSET_MAX_FOCUS, principleById } from '../lib/mindset'
import { todayISO } from '../lib/date'
import { useDevice } from '../components/shell/device'

/**
 * Mindset · practice one idea today (round two redesign, "Mind: Mindset").
 *
 * This view composes and decides; the cards are in `components/mindset/`.
 *
 * - Header: today's principle, how to use it, Mark practiced, a talk.
 * - Three cards: Try today, Also in focus, Where you practice.
 * - Behind Where you practice's two links, opened in place: Practice history
 *   (the 26-week calendar and category balance) and All principles (search,
 *   the category filter and the library). The brief asks for full pages with
 *   a Back link; a new route is shell work, so they open in place.
 *
 * The once-a-day pop-up (`PrincipleSpotlight`) and the large statement band
 * are gone: the header already says the principle.
 */
export function Mindset() {
  const { data, addMindsetFocus, setMindsetNote, removeMindsetFocus, toggleMindsetPractice } = useJournal()
  const [query, setQuery] = useState('')
  const focus = useMemo(() => data.mindsetFocus ?? [], [data.mindsetFocus])
  const [historyOpen, setHistoryOpen] = useState(false)
  // Open on arrival from Guides (`?guide=1`, `lib/guides.ts`).
  const [libraryOpen, setLibraryOpen] = useState(useGuideArrival('mindset-library'))
  // A phone draws no charts (owner, 2026-10-28), so no practice history.
  const phone = useDevice() === 'mobile'
  // The library opens on ONE shelf, the leading principle's, not all of them
  // stacked (COD-468: 11.3 phone screens). `All` is one tap.
  const [filter, setFilter] = useState(() =>
    principleById(focus[0]?.principleId ?? '')?.category ?? MINDSET_LIBRARY[0].category)

  const today = todayISO()
  const log = data.mindsetPractice ?? {}
  const focusedIds = new Set(focus.map((f) => f.principleId))
  const full = focus.length >= MINDSET_MAX_FOCUS
  const lead = focus[0] ? principleById(focus[0].principleId) : undefined

  // Search and category are ANDed; search covers the line as well as the
  // title, since half of these are known by their line ("slow is smooth").
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return MINDSET_LIBRARY.filter(
      (p) =>
        (filter === 'All' || p.category === filter) &&
        (!q || `${p.title} ${p.why}`.toLowerCase().includes(q)),
    )
  }, [query, filter])

  const openLibrary = () => {
    setLibraryOpen(true)
    // A frame later, once the section exists.
    setTimeout(() => document.getElementById('mindset-library')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 0)
  }

  const toggleFocus = (principleId: string) => {
    const row = focus.find((f) => f.principleId === principleId)
    if (row) return removeMindsetFocus(row.id)
    if (full) {
      // Not a disabled button: "why can't I add this?" is answered in words.
      toast.info(`Focus is full, ${MINDSET_MAX_FOCUS} at a time. Swap one first.`)
      return
    }
    addMindsetFocus(principleId)
  }

  return (
    <Page width="wide">
      <PrincipleHeader
        principle={lead}
        practisedToday={!!focus[0] && (log[focus[0].principleId] ?? []).includes(today)}
        onPractise={() => focus[0] && toggleMindsetPractice(focus[0].principleId, today)}
        onChoose={openLibrary}
      />

      {/* Three across where there is room. A container query on the WRAPPER:
          an element cannot query itself. */}
      <div className="@container/mind">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 @3xl/mind:grid-cols-2 @5xl/mind:grid-cols-3">
          <DailyCard key={today} n={dailyCardFor(today).n} />
          <FocusSlots
            focus={focus}
            practiceLog={log}
            today={today}
            onNote={setMindsetNote}
            onSwap={(id) => { removeMindsetFocus(id); openLibrary() }}
            onTogglePractice={toggleMindsetPractice}
            onChoose={openLibrary}
          />
          <WherePractice
            log={log}
            historyOpen={historyOpen}
            libraryOpen={libraryOpen}
            onHistory={phone ? undefined : () => setHistoryOpen((v) => !v)}
            onLibrary={() => (libraryOpen ? setLibraryOpen(false) : openLibrary())}
          />
        </div>
      </div>

      {historyOpen && !phone && (
        <section id="mindset-history" aria-label="Practice history">
          <PracticeBand log={log} focusedIds={focusedIds} today={today} />
        </section>
      )}

      {libraryOpen && (
        <section id="mindset-library" aria-labelledby="mindset-library-h" className="scroll-mt-[calc(var(--header-h,3.5rem)+1rem)]">
          <h2 id="mindset-library-h" className="text-title font-bold text-fg-1">All principles</h2>
          <LibraryBar
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            shown={visible.length}
            total={MINDSET_LIBRARY.length}
          />
          <LibraryList principles={visible} focusedIds={focusedIds} full={full} onToggle={toggleFocus} />
        </section>
      )}
    </Page>
  )
}
