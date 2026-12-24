// ONE LINE of a "How to do it" card, and the approval rule (Task 13).
// Types and two helpers only, so the draft data files and `lib/howTo.ts` can
// both import them without a cycle.

/** One line of a card, and where it came from. */
export interface Line {
  text: string
  /** `existing`: already in the app, shows. `draft`: new, shows once approved. */
  source: 'existing' | 'draft'
  approvedBy?: string
  /** YYYY-MM-DD. */
  approvedOn?: string
}

/** The new lines for one exercise. `easier` and `harder` hold an exercise NAME. */
export interface HowToDraft {
  ready?: Line
  steps?: Line[]
  breathe?: Line
  feel?: Line
  mistake?: Line
  easier?: Line
  harder?: Line
}

/** A draft line. Approve it by adding a name and a date: `d('…', 'A. Name', '2027-01-05')`. */
export const d = (text: string, approvedBy?: string, approvedOn?: string): Line =>
  ({ text, source: 'draft', ...(approvedBy && { approvedBy }), ...(approvedOn && { approvedOn }) })

/** True when a line may appear in the app. */
export const isShown = (l: Line | undefined): l is Line =>
  !!l && (l.source === 'existing' || !!(l.approvedBy && l.approvedOn))
