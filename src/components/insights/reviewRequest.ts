/**
 * Open Insights with the weekly review already started, from another page
 * (Today's Next up). The same one-shot flag as `plan/overdue.ts`
 * `requestSort`: set it, navigate, and Insights takes it on mount.
 */
let reviewRequested = false
export const requestReview = () => { reviewRequested = true }
export const takeReviewRequest = () => { const r = reviewRequested; reviewRequested = false; return r }
