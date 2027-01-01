import { getDb } from '../src/server/db'
import { runSync, startSync } from '../src/server/sync/run'
const id = await startSync('handmatig')
if (!id) console.log('Er loopt al een synchronisatie.')
else { const r = await runSync(id); for (const s of r.steps) console.log(`${s.status.padEnd(12)} ${s.name}: ${s.summary}`); for (const e of r.errors) console.log('  fout:', e) }
await (await getDb()).close()
