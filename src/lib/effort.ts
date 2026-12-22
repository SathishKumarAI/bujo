/**
 * Effort as four words, the same in every sport (round two), over the stored
 * 1 to 10 RPE. Writing picks the middle of each band (3, 5, 7, 9); reading
 * puts any stored value in its band, so an old "6" reads as Hard and stays 6
 * until a word is pressed. The chips are `components/page/Effort.tsx`.
 */
export const EFFORT_WORDS = [
  { word: 'Easy', rpe: 3, upTo: 3 },
  { word: 'Medium', rpe: 5, upTo: 5 },
  { word: 'Hard', rpe: 7, upTo: 8 },
  { word: 'Max', rpe: 9, upTo: 10 },
] as const

/** The word for a stored RPE, or `null` when none is set. */
export function effortWord(rpe: string | number | undefined): string | null {
  const n = Number(rpe)
  if (rpe === '' || rpe == null || !Number.isFinite(n) || n <= 0) return null
  return EFFORT_WORDS.find((e) => n <= e.upTo)?.word ?? 'Max'
}
