import type BetterSqlite3 from 'better-sqlite3'
import { HttpError } from '../errors.js'
import type {
  CartLine,
  EventType,
  OrderItem,
  OrderSummary,
  Product,
  ProductRow,
  UserEvent,
} from '../types.js'

const SORTS: Record<string, string> = {
  featured: 'rating DESC, reviews DESC',
  priceAsc: 'price ASC',
  priceDesc: 'price DESC',
  rating: 'rating DESC',
  newest: 'id DESC',
}

const EVENT_TYPES: EventType[] = ['view', 'like', 'cart', 'purchase']

const round2 = (value: number): number => Math.round(value * 100) / 100

export function toProduct(row: ProductRow): Product {
  let tags: string[] = []
  try {
    const parsed: unknown = JSON.parse(row.tags)
    if (Array.isArray(parsed)) tags = parsed.filter((tag): tag is string => typeof tag === 'string')
  } catch {
    tags = []
  }
  return { ...row, tags }
}

export function listProducts(
  db: BetterSqlite3.Database,
  options: { category?: string; q?: string; sort?: string; limit?: number } = {},
): Product[] {
  const { category, q, sort = 'featured', limit = 50 } = options
  const clauses: string[] = []
  const params: Record<string, unknown> = {}

  if (category) {
    clauses.push('category = @category')
    params.category = category
  }
  if (q) {
    clauses.push('(name LIKE @q OR description LIKE @q OR tags LIKE @q)')
    params.q = `%${q}%`
  }

  const orderBy = SORTS[sort] ?? SORTS.featured
  params.limit = Math.min(Math.max(Math.trunc(limit), 1), 100)
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = db
    .prepare(`SELECT * FROM products ${where} ORDER BY ${orderBy} LIMIT @limit`)
    .all(params) as ProductRow[]
  return rows.map(toProduct)
}

export function getProduct(db: BetterSqlite3.Database, id: number): Product {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as ProductRow | undefined
  if (!row) throw new HttpError(404, `Product ${id} was not found`)
  return toProduct(row)
}

export function getCategories(db: BetterSqlite3.Database): string[] {
  const rows = db
    .prepare('SELECT DISTINCT category FROM products ORDER BY category')
    .all() as Array<{ category: string }>
  return rows.map((row) => row.category)
}

export function recordEvent(
  db: BetterSqlite3.Database,
  sessionId: string,
  productId: number,
  type: EventType,
): void {
  if (!EVENT_TYPES.includes(type)) throw new HttpError(400, `Unknown event type: ${type}`)
  getProduct(db, productId)
  db.prepare('INSERT INTO events (session_id, product_id, type) VALUES (?, ?, ?)').run(
    sessionId,
    productId,
    type,
  )
}

export function getEvents(db: BetterSqlite3.Database, sessionId: string): UserEvent[] {
  const rows = db
    .prepare(
      'SELECT product_id AS productId, type, created_at AS createdAt FROM events WHERE session_id = ? ORDER BY id',
    )
    .all(sessionId) as UserEvent[]
  return rows
}

export function addToCart(
  db: BetterSqlite3.Database,
  sessionId: string,
  productId: number,
  quantity: number,
): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new HttpError(400, 'quantity must be a positive integer')
  }
  const product = getProduct(db, productId)
  const current = db
    .prepare('SELECT quantity FROM cart_items WHERE session_id = ? AND product_id = ?')
    .get(sessionId, productId) as { quantity: number } | undefined
  if ((current?.quantity ?? 0) + quantity > product.stock) {
    throw new HttpError(409, `Only ${product.stock} units of ${product.name} are available`)
  }

  db.transaction(() => {
    db.prepare(`
      INSERT INTO cart_items (session_id, product_id, quantity) VALUES (?, ?, ?)
      ON CONFLICT(session_id, product_id) DO UPDATE SET quantity = excluded.quantity
    `).run(sessionId, productId, (current?.quantity ?? 0) + quantity)
    recordEvent(db, sessionId, productId, 'cart')
  })()
}

export function getCart(db: BetterSqlite3.Database, sessionId: string): CartLine[] {
  return db
    .prepare(`
      SELECT c.product_id AS productId, p.name, p.price, c.quantity,
             ROUND(c.quantity * p.price, 2) AS lineTotal
      FROM cart_items c JOIN products p ON p.id = c.product_id
      WHERE c.session_id = ? ORDER BY c.id
    `)
    .all(sessionId) as CartLine[]
}

export function removeFromCart(db: BetterSqlite3.Database, sessionId: string, productId: number): void {
  db.prepare('DELETE FROM cart_items WHERE session_id = ? AND product_id = ?').run(sessionId, productId)
}

export function clearCart(db: BetterSqlite3.Database, sessionId: string): void {
  db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(sessionId)
}

function getOrderItems(db: BetterSqlite3.Database, orderId: number): OrderItem[] {
  return db
    .prepare(`
      SELECT oi.product_id AS productId, p.name, oi.quantity, oi.unit_price AS unitPrice
      FROM order_items oi JOIN products p ON p.id = oi.product_id
      WHERE oi.order_id = ? ORDER BY oi.id
    `)
    .all(orderId) as OrderItem[]
}

function toOrderSummary(db: BetterSqlite3.Database, row: {
  id: number
  session_id: string
  total: number
  created_at: string
}): OrderSummary {
  return {
    id: row.id,
    sessionId: row.session_id,
    total: row.total,
    createdAt: row.created_at,
    items: getOrderItems(db, row.id),
  }
}

export function checkout(db: BetterSqlite3.Database, sessionId: string): OrderSummary {
  const lines = getCart(db, sessionId)
  if (lines.length === 0) throw new HttpError(400, 'Your cart is empty')

  for (const line of lines) {
    const product = getProduct(db, line.productId)
    if (product.stock < line.quantity) {
      throw new HttpError(409, `Only ${product.stock} units of ${product.name} are available`)
    }
  }

  const total = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0))

  return db.transaction(() => {
    const result = db.prepare('INSERT INTO orders (session_id, total) VALUES (?, ?)').run(sessionId, total)
    const orderId = Number(result.lastInsertRowid)
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)
    `)
    const reduceStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?')
    const markPurchase = db.prepare('INSERT INTO events (session_id, product_id, type) VALUES (?, ?, ?)')

    for (const line of lines) {
      insertItem.run(orderId, line.productId, line.quantity, line.price)
      reduceStock.run(line.quantity, line.productId)
      markPurchase.run(sessionId, line.productId, 'purchase')
    }
    db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(sessionId)

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as {
      id: number
      session_id: string
      total: number
      created_at: string
    }
    return toOrderSummary(db, row)
  })()
}

export function listOrders(db: BetterSqlite3.Database, sessionId: string): OrderSummary[] {
  const rows = db
    .prepare('SELECT * FROM orders WHERE session_id = ? ORDER BY id DESC')
    .all(sessionId) as Array<{
    id: number
    session_id: string
    total: number
    created_at: string
  }>
  return rows.map((row) => toOrderSummary(db, row))
}
