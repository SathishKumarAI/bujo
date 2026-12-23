import { useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowsClockwise, Heartbeat, Info, Link, X } from '@/components/icons'
import { Cell, Cells, FieldCell } from '../ui/cells'
import { InfoCell } from '../ui/infoCell'
import { useConfirm } from '../ConfirmDialog'
import { notify } from '../../lib/notify'
import { syncedAgo } from '../../lib/account'
import {
  authorizeUrl, connectWithPassphrase, disconnect, getConfig, loadConnection, subscribeConnections, type ProviderConfig,
} from '../../lib/import/connect'
import { HEALTH_PROVIDERS, type HealthProvider } from '../../lib/import/providers'
import { useFetchNow } from './useHealthConnect'

/**
 * SETTINGS › DATA › CONNECTED DEVICES. One group of rows per provider in
 * `lib/import/providers.ts`. Settings draws as a phone on every device
 * (`AsPhone`), so there is no desktop branch.
 *
 * OWNS: the drawing of four states: checking, not set up (the owner has not
 * put the keys in Vercel), connect, connected (last fetched, Fetch now,
 * Disconnect).
 * DOES NOT OWN: OAuth, tokens, fetching (`lib/import/connect.ts`), or the
 * write (`useHealthConnect.ts`). Failures are the quiet status line on the
 * connected row, never a dialog.
 */
export function HealthConnectCard() {
  return (
    <Cells title="Connected devices" aside="fetched when you open the app">
      {HEALTH_PROVIDERS.map((p) => <ProviderRows key={p.id} p={p} />)}
    </Cells>
  )
}

/** What the owner does, said in words, from `docs/health-integrations/owner-setup.md` §1. */
const setupSteps = (p: HealthProvider) => {
  const [first, ...rest] = p.setup ?? [
    `Only the app owner can do this: it needs a developer account at ${p.label}`,
    `Create an API application in the ${p.label} developer portal`,
    'Steps in full: docs/health-integrations/owner-setup.md, section 1',
  ]
  const last = rest.pop()!
  return [
    first, ...rest,
    `Register this redirect address: ${location.origin}/?health=${p.id}`,
    `Ask only for the scopes the app reads: ${p.scopes.join(', ')}`,
    `Put the keys in Vercel as ${p.env[0]} and ${p.env[1]}, then redeploy`,
    last,
  ]
}

/** A key provider (Garmin), from `owner-setup.md` §4. */
const keySetupSteps = (p: HealthProvider) => [
  `Only the app owner can do this: it needs your own ${p.label} Connect account`,
  `In ${p.label} Connect on the web, Settings, create a Personal API key (longest expiry)`,
  `Put it in Vercel as ${p.env[0]}, and a long passphrase of your own as ${p.env[1]}, then redeploy`,
  'The passphrase is what you type here to connect; the key never leaves the server',
  'Steps in full: docs/health-integrations/owner-setup.md, section 4',
]

const whatItFills = (p: HealthProvider) => [
  `Fills: ${p.fills.join(', ')}`,
  `Not kept, because the journal has no field for it: ${p.noHome.join(', ')}`,
  'A value you typed is never replaced; the row counts it as "kept yours"',
  'Fetching the same days again changes nothing',
  `The ${p.label} sign-in stays on this device and is never in a backup`,
]

function ProviderRows({ p }: { p: HealthProvider }) {
  const conn = useSyncExternalStore(subscribeConnections, () => loadConnection(p.id), () => null)
  const [cfg, setCfg] = useState<ProviderConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const confirm = useConfirm()
  const fetchNow = useFetchNow()

  useEffect(() => {
    let live = true
    void getConfig(p.id).then((c) => { if (live) setCfg(c) })
    return () => { live = false }
  }, [p.id])

  const connect = async () => {
    if (p.auth === 'key') {
      setError(null)
      try { await connectWithPassphrase(p, passphrase); setPassphrase(''); void fetchNow(p) }
      catch (e) { setError(e instanceof Error ? e.message : String(e)) }
      return
    }
    if (!cfg?.clientId) return
    window.location.assign(await authorizeUrl(p, cfg.clientId))
  }

  if (conn && !conn.reconnect) {
    const fetched = conn.lastFetchAt ? `last fetched ${syncedAgo(conn.lastFetchAt)}` : 'not fetched yet'
    return (
      <>
        <Cell icon={Heartbeat} tone="green" title={p.label} subtitle={`Connected · ${fetched}${conn.status ? ` · ${conn.status}` : ''}`} />
        <Cell icon={ArrowsClockwise} tone="blue" title={busy ? 'Fetching…' : 'Fetch now'} chevron={false}
          onPress={busy ? undefined : async () => { setBusy(true); try { await fetchNow(p) } finally { setBusy(false) } }} />
        <InfoCell title={`What ${p.label} fills`} points={whatItFills(p)} />
        <Cell icon={X} tone="red" title="Disconnect" label={p.label} chevron={false} onPress={async () => {
          const ok = await confirm({
            title: `Disconnect ${p.label}?`,
            description: p.auth === 'key'
              ? `This removes the ${p.label} sign-in from this device. The key stays in Vercel until you delete it in ${p.label} Connect. Days already imported stay in your journal.`
              : `This removes the ${p.label} sign-in from this device and asks ${p.label} to revoke it. Days already imported stay in your journal.`,
            confirmLabel: 'Disconnect',
            destructive: true,
          })
          if (!ok) return
          const r = await disconnect(p.id)
          if (r.revoked) notify.success(`Disconnected ${p.label}`)
          else notify.info(`${p.label} removed from this device`, r.manual)
        }} />
      </>
    )
  }

  if (!cfg) return <Cell icon={Heartbeat} tone="overlay1" title={p.label} subtitle="Checking…" />

  if (!cfg.configured) {
    return (
      <InfoCell icon={Info} title={p.label} subtitle="Not set up · the app owner adds the keys first" points={p.auth === 'key' ? keySetupSteps(p) : setupSteps(p)} />
    )
  }

  const keyed = p.auth === 'key'
  return (
    <>
      {keyed && <FieldCell label="Passphrase" type="password" value={passphrase} onChange={setPassphrase} placeholder={`set as ${p.env[1]}`} />}
      <Cell icon={Link} tone="green" title={conn?.reconnect ? `Connect ${p.label} again` : `Connect ${p.label}`}
        subtitle={error ?? conn?.status ?? (keyed ? 'Uses the key the owner put in Vercel' : `Opens ${p.label} to ask for your permission`)}
        onPress={keyed && !passphrase ? undefined : connect} />
      <InfoCell title={`What ${p.label} fills`} points={whatItFills(p)} />
    </>
  )
}
