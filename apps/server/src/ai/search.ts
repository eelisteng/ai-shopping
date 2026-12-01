import type BetterSqlite3 from 'better-sqlite3'
import { listProducts } from '../db/repository.js'
import type { Product, ScoredProduct } from '../types.js'

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'with', 'to', 'in', 'on', 'at', 'is', 'it',
  'my', 'me', 'i', 'want', 'need', 'show', 'find', 'something', 'please', 'can', 'you',
  'under', 'below', 'less', 'than', 'up', 'about', 'around', 'budget', 'max', 'that',
])

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000

/** BM25-style ranking over the product catalog, with small name/category/rating boosts. */
export function bm25Search(products: Product[], query: string, limit = 8): ScoredProduct[] {
  const terms = Array.from(new Set(tokenize(query)))
  if (terms.length === 0 || products.length === 0) return []

  const documents = products.map((product) =>
    tokenize(`${product.name} ${product.category} ${product.tags.join(' ')} ${product.description}`),
  )
  const averageLength =
    documents.reduce((sum, document) => sum + document.length, 0) / documents.length || 1
  const documentFrequency = new Map<string, number>()

  for (const document of documents) {
    const unique = new Set(document)
    for (const term of terms) {
      if (unique.has(term)) documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)
    }
  }

  const k1 = 1.5
  const b = 0.75
  const normalisedQuery = query.trim().toLowerCase()

  return products
    .map((product, index) => {
      const document = documents[index]
      const termFrequency = new Map<string, number>()
      for (const token of document) {
        termFrequency.set(token, (termFrequency.get(token) ?? 0) + 1)
      }

      let score = 0
      for (const term of terms) {
        const frequency = termFrequency.get(term) ?? 0
        if (frequency === 0) continue
        const df = documentFrequency.get(term) ?? 0
        const idf = Math.log(1 + (products.length - df + 0.5) / (df + 0.5))
        score += (idf * frequency * (k1 + 1)) / (frequency + k1 * (1 - b + (b * document.length) / averageLength))
      }

      const matched = terms.filter((term) => termFrequency.has(term))
      if (matched.length === 0) return null

      if (product.name.toLowerCase().includes(normalisedQuery)) score += 3
      if (terms.some((term) => product.category.toLowerCase() === term)) score += 1.2
      score += (product.rating - 3) * 0.08

      return {
        ...product,
        score: round3(score),
        reason: `Matched ${matched.slice(0, 3).join(', ')}`,
      } satisfies ScoredProduct
    })
    .filter((product): product is ScoredProduct => product !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(limit, 50)))
}

export function searchProducts(db: BetterSqlite3.Database, query: string, limit = 8): ScoredProduct[] {
  return bm25Search(listProducts(db, { limit: 100 }), query, limit)
}
