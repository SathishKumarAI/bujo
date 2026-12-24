import { useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowsClockwise, Heartbeat, Link, X } from '@/components/icons'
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
 * OWNS: which providers are shown, and the drawing of two states: connect,
 * and connected (last fetched, Fetch now, Disconnect).
 * DOES NOT OWN: OAuth, tokens, fetching (`lib/import/connect.ts`), or the
 * write (`useHealthConnect.ts`). Failures are the quiet status line on the
 * connected row, never a dialog.
 *
 * A PROVIDER WITHOUT SERVER CONFIG SHOWS NOTHING (Task 10: "hide Oura, Garmin
 * and Google Health until they work"). `api/health-token` answers
 * `configured: false` until the owner puts the keys in Vercel, and a row that
 * cannot work is not drawn, not even disabled. A provider still connected on
 * this device stays, so it can be disconnected. With none to show, the whole
 * group is gone. The owner's setup steps live in
 * `docs/health-integrations/owner-setup.md`. Apple Health's file import is a
 * separate card (`AppleHealthCard`) and is not affected.
 */
export function HealthConnectCard() {
  const [cfgs, setCfgs] = useState<Partial<Record<HealthProvider['id'], ProviderConfig>>>({})
  // Re-render when a connection is saved or removed on this device.
  useSyncExternalStore(subscribeConnections, () => HEALTH_PROVIDERS.map((p) => (loadConnection(p.id) ? 1 : 0)).join(''), () => '')
  useEffect(() => {
    let live = true
    for (const p of HEALTH_PROVIDERS) void getConfig(p.id).then((c) => { if (live) setCfgs((m) => ({ ...m, [p.id]: c })) })
    return () => { live = false }
  }, [])
  const shown = HEALTH_PROVIDERS.filter((p) => cfgs[p.id]?.configured || loadConnection(p.id))
  if (shown.length === 0) return null
  return (
    <Cells title="Connected devices" aside="fetched when you open the app">
      {shown.map((p) => <ProviderRows key={p.id} p={p} cfg={cfgs[p.id] ?? null} />)}
    </Cells>
  )
}

const whatItFills = (p: HealthProvider) => [
  `Fills: ${p.fills.join(', ')}`,
  `Not kept, because the journal has no field for it: ${p.noHome.join(', ')}`,
  'A value you typed is never replaced; the row counts it as "kept yours"',
  'Fetching the same days again changes nothing',
  `The ${p.label} sign-in stays on this device and is never in a backup`,
]

function ProviderRows({ p, cfg }: { p: HealthProvider; cfg: ProviderConfig | null }) {
  const conn = useSyncExternalStore(subscribeConnections, () => loadConnection(p.id), () => null)
  const [busy, setBusy] = useState(false)
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const confirm = useConfirm()
  const fetchNow = useFetchNow()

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

  if (!cfg?.configured) return null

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
