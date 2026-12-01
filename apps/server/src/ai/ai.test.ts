import { describe, expect, it } from 'vitest'
import { createDatabase } from '../db/index.js'
import { addToCart, recordEvent } from '../db/repository.js'
import { answerAssistant, classifyIntent, extractKeywords, extractMaxPrice } from './assistant.js'
import { recommendProducts } from './recommend.js'
import { bm25Search, searchProducts, tokenize } from './search.js'

describe('local AI engine', () => {
  const db = createDatabase(':memory:')

  it('tokenises queries and drops filler words', () => {
    expect(tokenize('Wireless, headphones!')).toEqual(['wireless', 'headphones'])
    expect(extractKeywords('Please show me headphones under 200')).toBe('headphones')
    expect(extractMaxPrice('something under $200')).toBe(200)
  })

  it('ranks relevant products first with BM25', () => {
    const results = searchProducts(db, 'wireless headphones', 5)
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].name.toLowerCase()).toContain('headphone')
    expect(results.every((product) => product.score > 0)).toBe(true)

    const unrelated = bm25Search([], 'headphones')
    expect(unrelated).toEqual([])
  })

  it('classifies shopping intents', () => {
    expect(classifyIntent('hello')).toBe('greeting')
    expect(classifyIntent('what is in my cart')).toBe('cart')
    expect(classifyIntent('recommend a gift')).toBe('recommendation')
    expect(classifyIntent('noise cancelling headphones')).toBe('search')
    expect(classifyIntent('?')).toBe('clarify')
  })

  it('answers budget-constrained searches deterministically', async () => {
    const reply = await answerAssistant(db, 'show me headphones under 100', 'budget-shopper')
    expect(reply.intent).toBe('search')
    expect(reply.engine).toBe('local')
    expect(reply.products.length).toBeGreaterThan(0)
    expect(reply.products.every((product) => product.price <= 100)).toBe(true)
  })

  it('switches from trending to personalized recommendations after events', () => {
    const cold = recommendProducts(db, 'new-user', 4)
    expect(cold.strategy).toBe('trending')

    recordEvent(db, 'warm-user', 1, 'view')
    addToCart(db, 'warm-user', 1, 1)
    const warm = recommendProducts(db, 'warm-user', 4)
    expect(warm.strategy).toBe('personalized')
    expect(warm.items.some((item) => item.category === 'Audio')).toBe(true)
    expect(warm.items.every((item) => item.id !== 1)).toBe(true)
  })

  it('summarises the cart through the assistant', async () => {
    addToCart(db, 'cart-user', 18, 2)
    const reply = await answerAssistant(db, 'what is in my cart', 'cart-user')
    expect(reply.intent).toBe('cart')
    expect(reply.answer).toContain('$118.00')
  })
})
