import { ArrowSquareOut, Cake } from '@/components/icons'
import { Icon } from '@/components/Icon'
import { useState } from 'react'
import { useJournal } from '../../store'
import { notify } from '../../lib/notify'
import { Band, BandCell, BandRow } from '../mod'
import { Button } from '../ui/button'
import { fetchGithubProfile } from '../../lib/enrich'
import { MONTHS } from '../../lib/date'
import { Sheet } from '../ui/sheet'
import { useDevice } from '../shell/device'
import { useConfirm } from '../ConfirmDialog'

/**
 * People: friends and birthdays, as one band with two cells and ONE add
 * form ("Add a person") that writes both records.
 *
 * This replaces `components/FriendsCard.tsx`, which had exactly one call site
 * (this page) and existed only because the page was made of cards.
 *
 * The only network call in here is opt-in GitHub enrichment: you type a public
 * username and the official API returns that person's public profile. No
 * scraping, no people-search, nothing fetched unless you ask.
 */
export function People() {
  const { data, addFriend, updateFriend, removeFriend, addBirthday, removeBirthday, undo } = useJournal()
  const friends = [...(data.friends ?? [])].sort((a, b) => a.name.localeCompare(b.name))

  const [name, setName] = useState('')
  const [month, setMonth] = useState(0) // 0 = no birthday given
  const [day, setDay] = useState(1)
  const [notes, setNotes] = useState('')
  const [gh, setGh] = useState('')
  const [busy, setBusy] = useState(false)

  const phone = useDevice() === 'mobile'
  const confirm = useConfirm()
  const [adding, setAdding] = useState(false)

  /** Days until a friend's next birthday, from "MM-DD" or "YYYY-MM-DD". */
  function daysToBirthday(b?: string): number | null {
    if (!b) return null
    const md = b.length === 5 ? b : b.slice(5)
    const [mm, dd] = md.split('-').map(Number)
    if (!mm || !dd) return null
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    let next = new Date(now.getFullYear(), mm - 1, dd)
    if (next < startOfToday) next = new Date(now.getFullYear() + 1, mm - 1, dd)
    return Math.round((next.getTime() - startOfToday.getTime()) / 86_400_000)
  }

  /**
   * ONE form for a person (owner, 2026-12-22), and no new saved shape: the
   * friend record the old "Add friend" wrote, plus, when a birthday is given,
   * the birthday record the old "Add birthday" wrote. Both, because the
   * calendar export (`lib/ics.ts`) reads only `birthdays`. The list dedupes
   * the pair on person + date. Two store changes, so Undo steps back two.
   */
  async function add() {
    if (!name.trim()) return
    setBusy(true)
    try {
      let enrich = {}
      if (gh.trim()) {
        const p = await fetchGithubProfile(gh)
        if (p) enrich = { avatar: p.avatar, bio: p.bio, company: p.company, links: p.htmlUrl ? [p.htmlUrl] : undefined }
        else notify.info('Added without a GitHub profile', 'That public profile could not be found, or GitHub rate-limited the lookup.')
      }
      const who = name.trim()
      const md = month ? `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : undefined
      addFriend({ name: who, github: gh.trim() || undefined, birthday: md, notes: notes.trim() || undefined, ...enrich })
      if (month) addBirthday({ name: who, month, day })
      const steps = month ? 2 : 1
      notify.undo(`${who} added`, () => { for (let i = 0; i < steps; i++) undo() })
      setName('')
      setMonth(0)
      setDay(1)
      setNotes('')
      setGh('')
      setAdding(false)
    } finally {
      setBusy(false)
    }
  }

  /** The birthday record the one form wrote beside this friend, if any. */
  function pairedBirthday(f: { name: string; birthday?: string }) {
    if (!f.birthday) return undefined
    const [m, d] = (f.birthday.length === 5 ? f.birthday : f.birthday.slice(5)).split('-').map(Number)
    return data.birthdays.find((b) => b.name.trim().toLowerCase() === f.name.trim().toLowerCase() && b.month === m && b.day === d)
  }

  async function deletePerson(f: (typeof friends)[number]) {
    // It removed on the first tap, with the birthday and profile.
    if (!(await confirm({ title: `Delete ${f.name}?`, description: 'Their birthday and profile go with them.', confirmLabel: 'Delete', destructive: true }))) return
    const paired = pairedBirthday(f)
    removeFriend(f.id)
    if (!paired) return
    // The list shows one birthday for the pair, so the delete takes both.
    removeBirthday(paired.id)
    notify.undo(`${f.name} deleted`, () => { undo(); undo() })
  }

  async function reEnrich(id: string, handle: string) {
    const p = await fetchGithubProfile(handle)
    if (p) updateFriend(id, { avatar: p.avatar, bio: p.bio, company: p.company, links: p.htmlUrl ? [p.htmlUrl] : undefined })
    else notify.error('Could not refresh that profile right now')
  }

  // One list from two sources, deduped on person + date. Concatenating them put
  // anyone who is both a friend and a birthday entry on the same day twice; the
  // friend record wins because it is the one carrying a profile.
  const friendBirthdays = friends
    .filter((f) => f.birthday)
    .map((f) => {
      const md = f.birthday!.length === 5 ? f.birthday! : f.birthday!.slice(5)
      const [m, d] = md.split('-').map(Number)
      return { id: `friend:${f.id}`, name: f.name, month: m, day: d, fromFriend: true }
    })
  const key = (b: { name: string; month: number; day: number }) => `${b.name.trim().toLowerCase()}|${b.month}|${b.day}`
  const birthdays = [...friendBirthdays, ...data.birthdays.map((b) => ({ ...b, fromFriend: false }))]
    .filter((b) => b.month >= 1 && b.month <= 12 && b.day >= 1 && b.day <= 31)
    .filter((b, i, all) => all.findIndex((o) => key(o) === key(b)) === i)
    .sort((a, b) => a.month - b.month || a.day - b.day)

  /* On a phone the form lives in a sheet behind one Add beside the heading:
     an always-open form was most of this page's phone height. */
  // Boxed 48px fields with visible labels (round two: a placeholder is not a
  // label), and one labelled secondary button.
  const field = 'mt-1 h-12 w-full rounded-control border border-line-strong bg-transparent px-3 text-body text-fg-1'
  const personForm = (
    <div className="grid gap-3">
      <label className="text-label text-fg-2">
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[9rem] flex-1 text-label text-fg-2">
          Birthday month, if you know it
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={field}>
            <option value={0}>No birthday</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </label>
        <label className="text-label text-fg-2">
          Day
          <input type="number" inputMode="numeric" min={1} max={31} value={day} disabled={!month}
            onChange={(e) => setDay(Number(e.target.value))} className={`${field} w-20`} />
        </label>
      </div>
      <label className="text-label text-fg-2">
        Notes, if any
        <input value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
      </label>
      <label className="text-label text-fg-2">
        GitHub username, if any
        <input value={gh} onChange={(e) => setGh(e.target.value)} className={field} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="lg" onClick={add} disabled={busy}>
          {busy ? 'Adding' : 'Add person'}
        </Button>
        <p className="min-w-0 flex-1 text-label text-fg-2">The GitHub pull uses the official public API and only data they have made public.</p>
      </div>
    </div>
  )

  return (
    <Band className="border-b-0">
      <BandRow>
        <BandCell className="basis-[24rem]">
          {phone ? (
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-heading font-medium text-fg-1">Friends</h2>
              <Button variant="secondary" size="lg" onClick={() => setAdding(true)} className="shrink-0">Add a person</Button>
            </div>
          ) : <h2 className="text-heading font-medium text-fg-1">Friends</h2>}
          <p className="mt-1 mb-3 text-label text-pretty text-fg-2">A name, and a birthday or notes if you have them.</p>

          {phone ? <Sheet open={adding} onOpenChange={setAdding} title="Add a person" description="A name; the rest is optional">{personForm}</Sheet> : (
            <>
              <h3 className="mb-2 text-body font-medium text-fg-1">Add a person</h3>
              {personForm}
            </>
          )}

          {friends.length === 0 ? (
            <p className="mt-4 text-body text-fg-2">Friends you add show here, with their birthdays.</p>
          ) : (
            <ul className="mt-4">
              {friends.map((f) => {
                const d = daysToBirthday(f.birthday)
                return (
                  <li key={f.id} className="flex items-start gap-3 border-t border-line py-2.5">
                    {f.avatar ? (
                      <img src={f.avatar} alt="" className="size-9 shrink-0 rounded-pill" />
                    ) : (
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-pill bg-sec-soft text-label text-sec-text">
                        {f.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1 text-body">
                      <p className="truncate text-fg-1">
                        {f.name}
                        {d != null && <span className="ml-2 inline-flex items-center gap-1 text-fg-2"><Icon as={Cake} size="sm" /> {d === 0 ? 'today' : `${d}d`}</span>}
                      </p>
                      {f.notes && <p className="text-pretty text-fg-2">{f.notes}</p>}
                      {f.bio && <p className="truncate text-fg-2">{f.bio}</p>}
                      {f.company && <p className="truncate text-fg-2">{f.company}</p>}
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-4 text-label">
                        {(f.links ?? []).map((l) => (
                          <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sec-text hover:underline">
                            <Icon as={ArrowSquareOut} size="sm" /> {new URL(l).hostname.replace('www.', '')}
                          </a>
                        ))}
                        {f.github && (
                          <button onClick={() => reEnrich(f.id, f.github!)} className="min-h-11 text-label font-medium text-sec-text hover:underline">
                            Refresh profile
                          </button>
                        )}
                      </div>
                    </div>
                    {/* A labelled Delete, always visible (was a hover-only ×). */}
                    <Button
                      variant="danger"
                      size="lg"
                      onClick={() => deletePerson(f)}
                      aria-label={`Delete ${f.name}`}
                    >
                      Delete
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </BandCell>

        <BandCell className="basis-[18rem]">
          <h2 className="text-heading font-medium text-fg-1">Birthdays</h2>
          <p className="mt-1 mb-3 text-label text-fg-2">Every year, from the people you add.</p>

          {birthdays.length === 0 ? (
            <p className="mt-4 text-body text-fg-2">Add a person with a birthday and it comes back every year.</p>
          ) : (
            <ul className="mt-4">
              {birthdays.map((b) => (
                <li key={b.id} className="flex min-h-11 items-center gap-3 border-t border-line py-1 text-body">
                  <span className="min-w-0 flex-1 truncate text-fg-1">{b.name}</span>
                  <span className="num shrink-0 text-fg-2">
                    {MONTHS[b.month - 1].slice(0, 3)} {b.day}
                  </span>
                  {b.fromFriend ? (
                    <span className="shrink-0 text-label text-fg-2">Friend</span>
                  ) : (
                    <Button
                      variant="danger"
                      size="lg"
                      onClick={async () => {
                        if (await confirm({ title: `Delete ${b.name}'s birthday?`, description: `${MONTHS[b.month - 1]} ${b.day} stops coming back each year.`, confirmLabel: 'Delete', destructive: true })) removeBirthday(b.id)
                      }}
                      aria-label={`Delete ${b.name}'s birthday`}
                    >
                      Delete
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </BandCell>
      </BandRow>
    </Band>
  )
}
