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
 * Adding a provider (Withings, Health Auto Export) is: a parser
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
import { garminToRecords } from './garmin'
import { googleHealthToRecords } from './google-health'

export interface HealthProvider {
  id: Extract<ImportSource, 'oura' | 'garmin' | 'google-health'>
  label: string
  /** `key`: no authorize page. The server holds a key the owner made and mints
   *  a token only for someone who knows the owner's passphrase (env[1]). */
  auth?: 'key'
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
  env: readonly [clientIdOrKey: string, secretOrPassphrase: string]
  toRecords: (payload: unknown) => ParseResult
  /** Extra authorize-URL params the provider needs (Google: offline access). */
  authParams?: Readonly<Record<string, string>>
  /** What the row says when the token is refused and the person must connect again. */
  reconnectHint?: string
  /** The owner's steps in the "not set up" sheet, when the generic ones do not fit. */
  setup?: readonly string[]
  /** Where a person removes this app's access by hand when the app cannot (DATA-5). */
  revokeHere: string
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
    revokeHere: 'the Oura app, Settings, App integrations',
  },
  {
    id: 'garmin',
    label: 'Garmin',
    auth: 'key',
    authorizeUrl: '',
    scopes: [],
    // shortcut: only the token call is documented; the data host and paths are
    // the Health API's pull paths, unverified on the Personal API. Fix here and
    // in `api/health-token.ts` together once a real key answers.
    tokenHost: 'personal.connectapi.garmin.com',
    apiHost: 'personal.connectapi.garmin.com',
    paths: ['/wellness-api/rest/dailies', '/wellness-api/rest/sleeps', '/wellness-api/rest/activities'],
    fills: ['Sleep hours', 'Resting heart rate', 'Steps', 'Active calories', 'Workouts'],
    noHome: ['HRV', 'Body battery', 'Stress level', 'Sleep score', 'SpO2', 'Respiration', 'Heart-rate samples', "Women's health"],
    env: ['GARMIN_PERSONAL_API_KEY', 'GARMIN_OWNER_PASSPHRASE'],
    toRecords: garminToRecords,
    revokeHere: 'Garmin Connect on the web, Settings, Personal API key',
  },
  {
    id: 'google-health',
    label: 'Google Health',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    // All three are Restricted scopes (https://developers.google.com/health/scopes):
    // fine for the owner as a test user, a security review before anyone else.
    // Read only, and only the three families mapped. No reproductive_health:
    // menstrual data is write only in the API and never read here.
    scopes: [
      'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
      'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
      'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
    ],
    tokenHost: 'oauth2.googleapis.com',
    apiHost: 'health.googleapis.com',
    // Lists for sessions and daily values, daily roll-ups for minute data:
    // the server builds each filter or roll-up body from the two days.
    paths: [
      '/v4/users/me/dataTypes/sleep/dataPoints',
      '/v4/users/me/dataTypes/daily-resting-heart-rate/dataPoints',
      '/v4/users/me/dataTypes/exercise/dataPoints',
      '/v4/users/me/dataTypes/weight/dataPoints',
      '/v4/users/me/dataTypes/body-fat/dataPoints',
      '/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp',
      '/v4/users/me/dataTypes/active-energy-burned/dataPoints:dailyRollUp',
    ],
    fills: ['Sleep hours', 'Resting heart rate (daily)', 'Steps', 'Active calories', 'Workouts', 'Weight', 'Body fat'],
    noHome: ['HRV', 'Sleep stages', 'SpO2', 'Respiratory rate', 'VO2 max', 'Heart-rate samples', 'Sleep temperature'],
    env: ['GOOGLE_HEALTH_CLIENT_ID', 'GOOGLE_HEALTH_CLIENT_SECRET'],
    toRecords: googleHealthToRecords,
    revokeHere: 'myaccount.google.com/connections',
    // A refresh token only with offline access; consent every time so a
    // reconnect after the 7-day Testing expiry gets a new one.
    authParams: { access_type: 'offline', prompt: 'consent' },
    reconnectHint: 'Connect again (Google asks every 7 days while the app is in testing)',
    setup: [
      'Only the app owner can do this: it needs a Google Cloud project',
      'Enable the Google Health API, make a Web application OAuth client, and add yourself as a test user (a personal Google account)',
      'Steps in full: docs/health-integrations/owner-setup.md, "How to switch on Google Health"',
    ],
  },
]

export type HealthProviderId = HealthProvider['id']

export const providerById = (id: string): HealthProvider | undefined =>
  HEALTH_PROVIDERS.find((p) => p.id === id)
