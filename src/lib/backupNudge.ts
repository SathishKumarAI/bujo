import { addDays, dayDiff } from './date'

/**
 * WHEN TODAY ASKS FOR A BACKUP.
 *
 * Owns the rule only; the card is `components/BackupNudge.tsx`. A journal that
 * syncs already has a second copy, so the ask is for local-only journals.
 * "Remind me next week" snoozes it on this device for `SNOOZE_DAYS`.
 *
 * DEFINITIONS (both come from `dataSummary` in `csv.ts`):
 * - `records` = every record the journal holds: entries, workouts, metrics,
 *   gratitude, memories and the other domains it counts.
 * - `activeDays` = distinct days that have at least one dated record.
 *
 * THE RULE
 * - Fewer than `MIN_ACTIVE_DAYS` (7) active days: never ask. A new journal has
 *   nothing to lose.
 * - `BUSY_RECORDS` (50) records or more: ask when the last copy is 14 days old.
 * - Fewer records: ask when it is 30 days old.
 * - No copy yet: ask once the first condition is met.
 */
export const BACKUP_STALE_DAYS = 30
export const BACKUP_BUSY_STALE_DAYS = 14
export const BUSY_RECORDS = 50
export const MIN_ACTIVE_DAYS = 7
export const SNOOZE_DAYS = 7

export interface BackupStaleInput {
  today: string
  /** `settings.lastBackup`, an ISO day, or undefined when never. */
  lastBackup?: string
  records: number
  activeDays: number
}

export interface BackupNudgeInput extends BackupStaleInput {
  /** ISO day the snooze runs out, or '' when not snoozed. */
  snoozedUntil: string
  syncOn: boolean
}

/** True when a copy is overdue. Shared by the Today ask and the suggestion list. */
export function backupStale({ today, lastBackup, records, activeDays }: BackupStaleInput): boolean {
  if (records === 0 || activeDays < MIN_ACTIVE_DAYS) return false
  const limit = records >= BUSY_RECORDS ? BACKUP_BUSY_STALE_DAYS : BACKUP_STALE_DAYS
  return !lastBackup || dayDiff(lastBackup.slice(0, 10), today) >= limit
}

export function backupDue({ snoozedUntil, syncOn, today, ...rest }: BackupNudgeInput): boolean {
  if (syncOn) return false
  if (snoozedUntil && today < snoozedUntil) return false
  return backupStale({ today, ...rest })
}

export const snoozeUntil = (today: string) => addDays(today, SNOOZE_DAYS)
