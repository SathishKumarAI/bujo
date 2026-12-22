import { addDays, dayDiff } from './date'

/**
 * WHEN TODAY ASKS FOR A BACKUP.
 *
 * Owns the rule only; the card is `components/BackupNudge.tsx`. A journal that
 * syncs already has a second copy, so the ask is for local-only journals with
 * something in them and no copy in a month. "Remind me next week" snoozes it
 * on this device for `SNOOZE_DAYS`.
 */
export const BACKUP_STALE_DAYS = 30
export const SNOOZE_DAYS = 7

export interface BackupNudgeInput {
  today: string
  /** `settings.lastBackup`, an ISO day, or undefined when never. */
  lastBackup?: string
  /** ISO day the snooze runs out, or '' when not snoozed. */
  snoozedUntil: string
  syncOn: boolean
  records: number
}

export function backupDue({ today, lastBackup, snoozedUntil, syncOn, records }: BackupNudgeInput): boolean {
  if (syncOn || records === 0) return false
  if (snoozedUntil && today < snoozedUntil) return false
  return !lastBackup || dayDiff(lastBackup.slice(0, 10), today) >= BACKUP_STALE_DAYS
}

export const snoozeUntil = (today: string) => addDays(today, SNOOZE_DAYS)
