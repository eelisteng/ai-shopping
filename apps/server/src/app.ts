import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import type BetterSqlite3 from 'better-sqlite3'
import { answerAssistant, type AssistantOptions } from './ai/assistant.js'
import { recommendProducts } from './ai/recommend.js'
import { searchProducts } from './ai/search.js'
import * as repository from './db/repository.js'
import { HttpError } from './errors.js'

const searchSchema = z.object({
  query: z.string().trim().min(1).max(200),
  limit: z.number().int().min(1).max(50).default(8),
})
const recommendationSchema = z.object({
  limit: z.number().int().min(1).max(50).default(6),
})
const assistantSchema = z.object({
  message: z.string().trim().min(1).max(500),
})
const cartSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99).default(1),
})
const eventSchema = z.object({
  productId: z.number().int().positive(),
  type: z.enum(['view', 'like', 'cart', 'purchase']),
})
const productQuerySchema = z.object({
  category: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).optional(),
  sort: z.enum(['featured', 'priceAsc', 'priceDesc', 'rating', 'newest']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})

function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new HttpError(
      400,
      result.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('; '),
    )
  }
  return result.data as z.infer<S>
}

function sessionOf(req: Request): string {
  const raw = req.header('x-session-id') ?? req.query.sessionId
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 100) : 'demo-session'
}

function resolveWebDist(): string | undefined {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    process.env.WEB_DIST_PATH,
    path.resolve(here, '../../web/dist'),
    path.resolve(process.cwd(), 'apps/web/dist'),
  ].filter((candidate): candidate is string => Boolean(candidate))
  return candidates.find((candidate) => existsSync(path.join(candidate, 'index.html')))
}

export interface AppOptions {
  serveWeb?: boolean
  ai?: AssistantOptions
}

export function createApp(db: BetterSqlite3.Database, options: AppOptions = {}): express.Express {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors())
  app.use(express.json({ limit: '64kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ai-shopping', timestamp: new Date().toISOString() })
  })

  app.get('/api/products', (req, res) => {
    const query = parse(productQuerySchema, req.query)
    res.json({
      items: repository.listProducts(db, query),
      categories: repository.getCategories(db),
    })
  })

  app.get('/api/products/:id', (req, res) => {
    const id = parse(z.coerce.number().int().positive(), req.params.id)
    res.json(repository.getProduct(db, id))
  })

  app.post('/api/search', (req, res) => {
    const { query, limit } = parse(searchSchema, req.body)
    res.json({ query, engine: 'bm25-local', items: searchProducts(db, query, limit) })
  })

  app.post('/api/recommendations', (req, res) => {
    const { limit } = parse(recommendationSchema, req.body ?? {})
    const sessionId = sessionOf(req)
    const result = recommendProducts(db, sessionId, limit)
    res.json({ strategy: result.strategy, items: result.items })
  })

  app.post('/api/assistant', (req, res, next) => {
    const { message } = parse(assistantSchema, req.body)
    void answerAssistant(db, message, sessionOf(req), options.ai)
      .then((reply) => res.json(reply))
      .catch(next)
  })

  app.get('/api/cart', (req, res) => {
    res.json({ items: repository.getCart(db, sessionOf(req)) })
  })

  app.post('/api/cart', (req, res) => {
    const { productId, quantity } = parse(cartSchema, req.body)
    const sessionId = sessionOf(req)
    repository.addToCart(db, sessionId, productId, quantity)
    res.status(201).json({ items: repository.getCart(db, sessionId) })
  })

  app.delete('/api/cart/:productId', (req, res) => {
    const productId = parse(z.coerce.number().int().positive(), req.params.productId)
    const sessionId = sessionOf(req)
    repository.removeFromCart(db, sessionId, productId)
    res.json({ items: repository.getCart(db, sessionId) })
  })

  app.post('/api/checkout', (req, res) => {
    res.status(201).json(repository.checkout(db, sessionOf(req)))
  })

  app.get('/api/orders', (req, res) => {
    res.json({ items: repository.listOrders(db, sessionOf(req)) })
  })

  app.post('/api/events', (req, res) => {
    const { productId, type } = parse(eventSchema, req.body)
    repository.recordEvent(db, sessionOf(req), productId, type)
    res.status(201).json({ recorded: true })
  })

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' })
  })

  if (options.serveWeb !== false) {
    const webDist = resolveWebDist()
    if (webDist) {
      app.use(express.static(webDist))
      app.get('*', (_req, res) => {
        res.sendFile(path.join(webDist, 'index.html'))
      })
    }
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message })
      return
    }
    console.error(error)
    res.status(500).json({ error: 'Internal server error' })
  })

  return app
}
