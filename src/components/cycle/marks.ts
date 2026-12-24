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
  bleed: 'border-primary bg-primary text-primary-foreground',
  fertile: 'border-primary bg-primary text-primary-foreground',
  felt: 'border-primary bg-primary text-primary-foreground',
  ink: 'border-primary bg-primary text-primary-foreground',
}

/** A solid mark: a period day, a bleeding bar, a feeling dot. */
export const FILL: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'bg-red text-crust',
  fertile: 'bg-green',
  felt: 'bg-mauve',
}

/** An outline or a line in the meaning's color. */
export const LINE: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'border-red',
  fertile: 'border-green',
  felt: 'border-mauve',
}

/** The CSS custom property, for SVG strokes and gradients. */
export const VAR: Record<'bleed' | 'fertile' | 'felt', string> = {
  bleed: 'var(--color-red)',
  fertile: 'var(--color-green)',
  felt: 'var(--color-mauve)',
}
