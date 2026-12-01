import type BetterSqlite3 from 'better-sqlite3'
import { getCart, getEvents, listProducts } from '../db/repository.js'
import type { EventType, ScoredProduct } from '../types.js'

const EVENT_WEIGHTS: Record<EventType, number> = {
  view: 1,
  like: 3,
  cart: 4,
  purchase: 6,
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000

export interface RecommendationResult {
  items: ScoredProduct[]
  strategy: 'personalized' | 'trending'
}

/** Content-based scoring from event/cart signals, falling back to popularity when there is no history. */
export function recommendProducts(
  db: BetterSqlite3.Database,
  sessionId: string,
  limit = 6,
): RecommendationResult {
  const products = listProducts(db, { limit: 100 })
  const events = getEvents(db, sessionId)
  const cart = getCart(db, sessionId)
  const signals = [
    ...events.map((event) => ({ productId: event.productId, weight: EVENT_WEIGHTS[event.type] })),
    ...cart.map((line) => ({ productId: line.productId, weight: EVENT_WEIGHTS.cart })),
  ]

  if (signals.length === 0) {
    const items = products
      .map((product) => ({
        ...product,
        score: round3(product.rating * 10 + Math.log1p(product.reviews)),
        reason: 'Trending in the catalog',
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
    return { items, strategy: 'trending' }
  }

  const categoryAffinity = new Map<string, number>()
  const tagAffinity = new Map<string, number>()
  const seen = new Set<number>()

  for (const signal of signals) {
    seen.add(signal.productId)
    const product = products.find((candidate) => candidate.id === signal.productId)
    if (!product) continue
    categoryAffinity.set(product.category, (categoryAffinity.get(product.category) ?? 0) + signal.weight)
    for (const tag of product.tags) {
      tagAffinity.set(tag, (tagAffinity.get(tag) ?? 0) + signal.weight)
    }
  }

  const maxCategory = Math.max(1, ...categoryAffinity.values())
  const maxTag = Math.max(1, ...tagAffinity.values())

  const items = products
    .filter((product) => !seen.has(product.id))
    .map((product) => {
      const categoryScore = (categoryAffinity.get(product.category) ?? 0) / maxCategory
      const tagScore =
        product.tags.reduce((sum, tag) => sum + (tagAffinity.get(tag) ?? 0), 0) / maxTag
      const score = categoryScore * 3 + tagScore * 2 + product.rating * 0.3 + Math.log1p(product.reviews) * 0.15
      const topTag = [...product.tags].sort(
        (a, b) => (tagAffinity.get(b) ?? 0) - (tagAffinity.get(a) ?? 0),
      )[0]
      const reason =
        (categoryAffinity.get(product.category) ?? 0) > 0
          ? `Because you liked ${product.category}${topTag && (tagAffinity.get(topTag) ?? 0) > 0 ? ` / ${topTag}` : ''}`
          : 'Similar to your recent activity'
      return { ...product, score: round3(score), reason }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(limit, 50)))

  return { items, strategy: 'personalized' }
}
