import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { SCHEMA } from './schema.js'
import { seedProducts } from './seed.js'

export function createDatabase(dbPath: string): Database.Database {
  const absolutePath = dbPath === ':memory:' ? dbPath : resolve(process.cwd(), dbPath)
  if (absolutePath !== ':memory:') {
    mkdirSync(dirname(absolutePath), { recursive: true })
  }

  const db = new Database(absolutePath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(SCHEMA)
  seedProducts(db)
  return db
}
