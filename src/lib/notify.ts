import { toast } from 'sonner'

/**
 * The app's feedback vocabulary. Views call these instead of importing sonner
 * (or reaching for a blocking `alert()`), so the look and the wording rules stay
 * in one place.
 */
export const notify = {
  success: (message: string, description?: string) => toast.success(message, { description }),
  error: (message: string, description?: string) => toast.error(message, { description, duration: 6000 }),
  info: (message: string, description?: string) => toast(message, { description }),

  /**
   * Confirm a destructive action *after* it happened, with a way back. The store
   * already keeps an undo stack — this makes it discoverable to people who don't
   * know ⌘Z exists.
   */
  undo: (message: string, onUndo: () => void) =>
    toast(message, {
      // One id, so the next change replaces this message instead of stacking:
      // Undo only ever pops the LAST step, and an older toast would lie.
      id: 'undo',
      duration: 10_000,
      // Inverted ground, so a change reads as a receipt rather than a notice,
      // and a 44px Undo (sonner draws its action button 24px tall).
      classNames: {
        toast: 'bg-fg-1! text-ink-0! border-fg-1!',
        actionButton: 'min-h-11! px-4! text-body! bg-ink-1! text-fg-1!',
      },
      action: { label: 'Undo', onClick: onUndo },
    }),

  /** Take the Undo toast down, when its step was already taken back another way. */
  dismissUndo: () => toast.dismiss('undo'),

  /** Resolve a promise with pending → success/error toasts (sync, import, export). */
  promise: <T>(p: Promise<T>, msgs: { loading: string; success: string; error: string }) =>
    toast.promise(p, msgs),
}
