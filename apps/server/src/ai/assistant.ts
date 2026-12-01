import type BetterSqlite3 from 'better-sqlite3'
import { z } from 'zod'
import { getCart, getProduct, listProducts } from '../db/repository.js'
import type { AssistantIntent, AssistantReply, Product } from '../types.js'
import { recommendProducts } from './recommend.js'
import { bm25Search, tokenize } from './search.js'

export interface AssistantOptions {
  apiKey?: string
  baseUrl?: string
  model?: string
  timeoutMs?: number
}

const INTENTS: AssistantIntent[] = ['greeting', 'search', 'recommendation', 'cart', 'clarify']

const FILLER_WORDS =
  /\b(under|below|less|than|up|to|about|around|budget|max|i|want|need|looking|look|for|show|me|find|some|something|please|can|you|give|recommend|suggest|what|should|a|an|the|is|it|my|with|and|or)\b/gi

export function classifyIntent(message: string): AssistantIntent {
  const text = message.toLowerCase().trim()
  if (/^(hi|hello|hey|yo|help)\b/.test(text)) return 'greeting'
  if (/\b(my cart|my basket|checkout|my order|in my cart)\b/.test(text)) return 'cart'
  if (/\b(recommend|suggest|for you|surprise me|what should i buy|gift idea)\b/.test(text)) {
    return 'recommendation'
  }
  if (text.length < 3) return 'clarify'
  return 'search'
}

export function extractMaxPrice(message: string): number | undefined {
  const match = message
    .toLowerCase()
    .match(/\b(under|below|less than|up to|budget|max|around)\s*[$¥€]?\s*(\d+(?:\.\d+)?)/)
  return match ? Number(match[2]) : undefined
}

export function extractKeywords(message: string): string {
  return tokenize(message.replace(FILLER_WORDS, ' ').replace(/[$¥€]?\s*\d+(?:\.\d+)?/g, ' ')).join(' ')
}

function productsForIntent(
  db: BetterSqlite3.Database,
  intent: AssistantIntent,
  message: string,
  sessionId: string,
  maxPrice?: number,
  keywords?: string,
): Product[] {
  if (intent === 'recommendation') return recommendProducts(db, sessionId, 4).items
  if (intent === 'cart') return getCart(db, sessionId).map((line) => getProduct(db, line.productId))
  if (intent === 'search') {
    const pool = listProducts(db, { limit: 100 }).filter(
      (product) => maxPrice == null || product.price <= maxPrice,
    )
    const ranked = bm25Search(pool, keywords ?? message, 4)
    if (ranked.length > 0) return ranked
    // A budget query can have no textual match; offer the best within budget instead.
    if (maxPrice != null) {
      return [...pool].sort((a, b) => b.rating - a.rating || a.price - b.price).slice(0, 4)
    }
    return []
  }
  return []
}

/** Deterministic, network-free assistant used by default and by the test suite. */
export function localAssistant(
  db: BetterSqlite3.Database,
  message: string,
  sessionId: string,
): AssistantReply {
  const intent = classifyIntent(message)
  const maxPrice = extractMaxPrice(message)
  const products = productsForIntent(db, intent, message, sessionId, maxPrice)

  let answer: string
  switch (intent) {
    case 'greeting':
      answer =
        'Hi! I can search the catalog, recommend products based on your activity, and summarise your cart. Try "wireless headphones under 200" or "recommend something for travel".'
      break
    case 'cart': {
      const lines = getCart(db, sessionId)
      const total = lines.reduce((sum, line) => sum + line.lineTotal, 0)
      answer = products.length
        ? `Your cart has ${products.length} item${products.length === 1 ? '' : 's'}, totalling $${total.toFixed(2)}. You can check out from the cart panel.`
        : 'Your cart is empty. Add something you like and ask me again.'
      break
    }
    case 'recommendation':
      answer = `I picked ${products.length} items for you using your recent activity${products.length ? ' — the first is ' + products[0].name : ''}.`
      break
    case 'search': {
      const keywords = extractKeywords(message)
      answer = products.length
        ? `I found ${products.length} match${products.length === 1 ? '' : 'es'} for "${keywords || message.trim()}"${maxPrice != null ? ` under $${maxPrice}` : ''}. The top result is ${products[0].name}.`
        : `No products matched "${keywords || message.trim()}"${maxPrice != null ? ` under $${maxPrice}` : ''}. Try a broader description.`
      break
    }
    case 'clarify':
      answer = 'Tell me what you are looking for — for example "noise cancelling headphones" or "recommend a gift".'
      break
  }

  return { answer, intent, products, engine: 'local' }
}

const llmDecisionSchema = z.object({
  intent: z.enum(INTENTS as [AssistantIntent, ...AssistantIntent[]]).optional(),
  keywords: z.string().max(200).optional(),
  maxPrice: z.number().min(0).nullable().optional(),
  answer: z.string().min(1).max(1000).optional(),
})

type LlmDecision = z.infer<typeof llmDecisionSchema>

async function askLlm(message: string, options: AssistantOptions): Promise<LlmDecision | null> {
  if (!options.apiKey) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000)
  try {
    const response = await fetch(`${options.baseUrl ?? 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model ?? 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You route shopping requests. Reply with JSON only: {"intent":"search|recommendation|cart|greeting|clarify","keywords":"search terms","maxPrice":number|null,"answer":"short friendly reply"}.',
          },
          { role: 'user', content: message },
        ],
      }),
      signal: controller.signal,
    })
    if (!response.ok) return null
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = payload.choices?.[0]?.message?.content
    if (!content) return null
    return llmDecisionSchema.parse(JSON.parse(content))
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Tries the optional LLM router, then falls back to the deterministic local engine. */
export async function answerAssistant(
  db: BetterSqlite3.Database,
  message: string,
  sessionId: string,
  options: AssistantOptions = {},
): Promise<AssistantReply> {
  const local = localAssistant(db, message, sessionId)
  const decision = await askLlm(message, options)
  if (!decision) return local

  const intent = decision.intent ?? local.intent
  const maxPrice = decision.maxPrice ?? (intent === local.intent ? extractMaxPrice(message) : undefined)
  const keywords = decision.keywords ?? (intent === local.intent ? extractKeywords(message) : undefined)
  return {
    answer: decision.answer ?? local.answer,
    intent,
    products: productsForIntent(db, intent, message, sessionId, maxPrice, keywords),
    engine: 'llm',
  }
}
