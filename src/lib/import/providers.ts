/**
 * THE HEALTH PROVIDER REGISTRY. One entry per networked health source.
 *
 * OWNS: what each provider is called, which scopes it asks for, where its
 * authorize page is, which API paths the app reads, which journal fields it
 * fills, and which parser turns its documents into records.
 * DOES NOT OWN: the OAuth dance and the network calls (`connect.ts`), the server side
 * (`api/health-token.ts`, which keeps its own copy of the hosts, paths and env
 * names because a Vercel function cannot import from `src/`; the copy is
 * asserted equal in `api/_health-token.test.ts`).
 *
 * Adding a provider (Garmin, Google Health, Health Auto Export) is: a parser
 * `<id>.ts`, an entry here, the same entry in `api/health-token.ts` PROVIDERS,
 * its id in `ImportSource` (`lib/ingest/envelope.ts`), and its env vars in
 * `docs/health-integrations/owner-setup.md`.
 *
 * This file names hosts but makes no request: the browser NAVIGATES to the
 * authorize page (not `connect-src`) and every API call goes through our own
 * function (`'self'`). So no provider host belongs in `vercel.json`.
 */
import type { ImportSource } from '../ingest/envelope'
import { ouraToRecords, type ParseResult } from './oura'

export interface HealthProvider {
  id: Extract<ImportSource, 'oura'>
  label: string
  /** The page the browser is sent to for consent. */
  authorizeUrl: string
  scopes: readonly string[]
  /** Hosts the SERVER talks to; listed here so the test can hold the server copy to them. */
  tokenHost: string
  apiHost: string
  /** Collection endpoints read on every fetch, each with `start_date`/`end_date`. */
  paths: readonly string[]
  /** Journal fields this provider fills, as the Settings row says them. */
  fills: readonly string[]
  /** Fields the provider has and the journal does not. Shown, never stored. */
  noHome: readonly string[]
  /** Vercel env var names. Docs and the row's "not set up" sheet quote these. */
  env: readonly [clientId: string, clientSecret: string]
  toRecords: (payload: unknown) => ParseResult
}

export const HEALTH_PROVIDERS: readonly HealthProvider[] = [
  {
    id: 'oura',
    label: 'Oura',
    authorizeUrl: 'https://cloud.ouraring.com/oauth/authorize',
    // `daily` covers daily_activity and sleep; `workout` the workout list.
    // Nothing else is read, so nothing else is asked for.
    scopes: ['daily', 'workout'],
    tokenHost: 'api.ouraring.com',
    apiHost: 'api.ouraring.com',
    paths: ['/v2/usercollection/sleep', '/v2/usercollection/daily_activity', '/v2/usercollection/workout'],
    fills: ['Sleep hours', 'Resting heart rate (overnight average)', 'Steps', 'Active calories', 'Workouts'],
    noHome: ['HRV', 'Readiness score', 'Sleep score', 'Temperature deviation', 'SpO2', 'Heart-rate samples'],
    env: ['OURA_CLIENT_ID', 'OURA_CLIENT_SECRET'],
    toRecords: ouraToRecords,
  },
]

export type HealthProviderId = HealthProvider['id']

export const providerById = (id: string): HealthProvider | undefined =>
  HEALTH_PROVIDERS.find((p) => p.id === id)
