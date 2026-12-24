/**
 * THE CYCLE PAGE'S MEANING COLORS, as whole Tailwind class names.
 *
 * Owns: which class paints a pressed answer, a calendar mark and a chart mark
 * for each meaning. Does not own: the values (theme blocks in `index.css` and
 * `lib/colors.ts`). One file so a color change is one edit, and so Tailwind's
 * scanner sees every class written out in full.
 *
 * Color never works alone here: a period is solid, an expected period is
 * dashed, fertile days are a line, a feeling is a dot (Part 5 of the brief).
 */
export type Meaning = 'bleed' | 'fertile' | 'felt' | 'ink'

/** A pressed answer: the fill, its border, and the text that reads on it. */
export const PRESSED: Record<Meaning, string> = {
  bleed: 'border-bleed bg-bleed text-onmark',
  fertile: 'border-fertile bg-fertile text-onmark',
  felt: 'border-felt bg-felt text-onmark',
  ink: 'border-primary bg-primary text-primary-foreground',
}

/** A solid mark: a period day, a bleeding bar, a feeling dot. */
export const FILL: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'bg-bleed text-onmark',
  fertile: 'bg-fertile',
  felt: 'bg-felt',
}

/** An outline or a line in the meaning's color. */
export const LINE: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'border-bleed',
  fertile: 'border-fertile',
  felt: 'border-felt',
}

/** The CSS custom property, for SVG strokes and gradients. */
export const VAR: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'var(--color-bleed)',
  fertile: 'var(--color-fertile)',
  felt: 'var(--color-felt)',
}
