import { createApp } from './app.js'
import { createDatabase } from './db/index.js'

const port = Number(process.env.PORT ?? 4000)
const host = process.env.HOST ?? '0.0.0.0'
const dbPath = process.env.DB_PATH ?? './data/shop.db'

const db = createDatabase(dbPath)
const server = createApp(db, {
  ai: {
    apiKey: process.env.AI_API_KEY || undefined,
    baseUrl: process.env.AI_BASE_URL,
    model: process.env.AI_MODEL,
  },
}).listen(port, host, () => {
  console.log(`[ai-shopping] API listening on http://${host}:${port}`)
  console.log(`[ai-shopping] database: ${dbPath}`)
})

function shutdown(signal: string): void {
  console.log(`[ai-shopping] ${signal} received, shutting down`)
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
