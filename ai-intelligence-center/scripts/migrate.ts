import { getDb } from '../src/server/db'
const db = await getDb()
console.log('Database is bijgewerkt.')
await db.close()
