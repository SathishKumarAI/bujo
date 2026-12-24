import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Kbd } from './Kbd'
import { EXTRA_JUMPS, sectionsShown, type SectionGates } from './shell/sections'
import { VIEW_CHROME } from './shell/viewChrome'
import { MOD } from '../lib/platform'


const groupsFor = (gates: SectionGates): { title: string; items: { keys: string[]; desc: string }[] }[] => [
  {
    title: 'Anywhere',
    items: [
      { keys: [MOD, 'K'], desc: 'Search: jump to a view or run a command' },
      { keys: [MOD, 'Z'], desc: 'Undo the last change' },
      { keys: [MOD, '⇧', 'Z'], desc: 'Redo' },
      { keys: ['n'], desc: 'Search or add: find or capture anything' },
      { keys: ['?'], desc: 'This cheatsheet' },
      { keys: ['Esc'], desc: 'Close any dialog' },
    ],
  },
  {
    // Built from the same tables `AppShell`'s `g` chords are, so the sheet
    // cannot list a key that goes nowhere. It did: `g s` for Stats, with Body
    // and Mind missing (round two brief, "Keyboard shortcuts list").
    title: 'Go to',
    items: [
      // Only the pages that are on (Settings › What to track), as `AppShell` binds them.
      ...sectionsShown(gates).map((s) => ({ keys: ['g', s.jump], desc: s.label })),
      ...Object.entries(EXTRA_JUMPS).filter(([, v]) => gates.shown?.(v) ?? true).map(([k, v]) => ({ keys: ['g', k], desc: VIEW_CHROME[v].title })),
    ],
  },
]

export function ShortcutHelp({ open, onClose, gates }: { open: boolean; onClose: () => void; gates: SectionGates }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {groupsFor(gates).map((g) => (
            <div key={g.title}>
              <div className="mb-2 font-mono text-micro uppercase tracking-widest text-fg-2">
                {g.title}
              </div>
              <div className="flex flex-col gap-1">
                {g.items.map((s) => (
                  <div
                    key={s.desc}
                    className="flex items-center justify-between gap-4 rounded-card px-2 py-2 hover:bg-ink-2/60"
                  >
                    <span className="text-body text-fg-1">{s.desc}</span>
                    <span className="flex shrink-0 gap-1">
                      {s.keys.map((k, i) => (
                        <Kbd key={i}>{k}</Kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
