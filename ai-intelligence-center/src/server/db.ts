import 'server-only'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { seed } from './seed'

export class ConfigError extends Error {}

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>
export interface Db { query: Query; tx: <R>(fn: (query: Query) => Promise<R>) => Promise<R>; close: () => Promise<void> }

/** Supabase of andere Postgres. Werkt ook achter de transaction pooler: geen benoemde statements. */
async function connectPostgres(url: string): Promise<Db> {
  const { Pool } = await import('pg')
  const local = /@(localhost|127\.0\.0\.1|\/)/.test(url)
  const ca = process.env.DATABASE_CA_CERT
  const pool = new Pool({
    connectionString: url.replace(/[?&]sslmode=[^&]*/, ''), max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000,
    // Supabase gebruikt een eigen certificaat. Met DATABASE_CA_CERT wordt het gecontroleerd, zonder is de verbinding alleen versleuteld.
    ssl: local ? false : ca ? { ca } : { rejectUnauthorized: false },
  })
  pool.on('error', (e) => console.error('databaseverbinding', e.message))
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[],
    tx: async (fn) => {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const result = await fn(async <T,>(text: string, params: unknown[] = []) => (await client.query(text, params)).rows as T[])
        await client.query('commit')
        return result
      } catch (e) {
        await client.query('rollback')
        throw e
      } finally { client.release() }
    },
    close: () => pool.end(),
  }
}

/** Ingebouwde Postgres voor lokaal gebruik en tests. */
async function connectLocal(dir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite')
  if (dir) (await import('node:fs')).mkdirSync(dir, { recursive: true })
  const pg = dir ? new PGlite(dir) : new PGlite()
  await pg.waitReady
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
    tx: (fn) => pg.transaction((t) => fn(async <T,>(text: string, params: unknown[] = []) => (await t.query<T>(text, params)).rows)),
    close: () => pg.close(),
  }
}

const statements = (file: string) => {
  // Splitst op puntkomma's buiten $$-blokken, want de driver voert met parameters één opdracht tegelijk uit.
  return file.split(/(\$\$[\s\S]*?\$\$)/).reduce<string[]>((acc, part, i) => {
    if (i % 2) { acc[acc.length - 1] += part; return acc }
    const [head = '', ...rest] = part.replace(/--.*$/gm, '').split(';')
    if (acc.length) acc[acc.length - 1] += head; else acc.push(head)
    return [...acc, ...rest]
  }, []).map((s) => s.trim()).filter(Boolean)
}

export async function migrate(db: Db) {
  const dir = join(process.cwd(), 'supabase', 'migrations')
  await db.tx(async (q) => {
    await q('select pg_advisory_xact_lock(724311)')
    await q('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())')
    await q('alter table schema_migrations enable row level security')
    const done = new Set((await q<{ name: string }>('select name from schema_migrations')).map((r) => r.name))
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      if (done.has(name)) continue
      for (const s of statements(readFileSync(join(dir, name), 'utf8'))) await q(s)
      await q('insert into schema_migrations (name) values ($1)', [name])
    }
    await seed(q)
  })
}

export async function openDb(options: { url?: string; dir?: string } = {}): Promise<Db> {
  const db = options.url ? await connectPostgres(options.url) : await connectLocal(options.dir)
  await migrate(db)
  return db
}

const store = globalThis as unknown as { __aicDb?: Promise<Db> }

/** Eén verbinding per proces. Werkt het schema zelf bij, dus er is geen aparte stap nodig na een update. */
export function getDb(): Promise<Db> {
  if (!store.__aicDb) {
    const url = process.env.DATABASE_URL
    if (!url && process.env.NODE_ENV === 'production') return Promise.reject(new ConfigError('DATABASE_URL ontbreekt'))
    store.__aicDb = openDb(url ? { url } : { dir: join(process.cwd(), '.data', 'pg') })
    store.__aicDb.catch(() => { store.__aicDb = undefined })
  }
  return store.__aicDb
}

/** Voor tests: gebruik deze database in plaats van de ingestelde. */
export const useDb = (db: Db) => { store.__aicDb = Promise.resolve(db) }

export const q = async <T = Record<string, unknown>>(text: string, params?: unknown[]) => (await getDb()).query<T>(text, params)
