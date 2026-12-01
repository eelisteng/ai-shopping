import { describe, expect, it } from 'vitest'
import { createDatabase } from './index.js'
import * as repository from './repository.js'
import { SEED_PRODUCTS } from './seed.js'

describe('SQLite repository', () => {
  it('seeds the catalog once and exposes categories', () => {
    const db = createDatabase(':memory:')
    expect(repository.listProducts(db)).toHaveLength(SEED_PRODUCTS.length)
    expect(repository.getCategories(db)).toContain('Audio')
    createDatabase(':memory:')
    expect(repository.listProducts(db)).toHaveLength(SEED_PRODUCTS.length)
  })

  it('filters by category and sorts by price', () => {
    const db = createDatabase(':memory:')
    const audio = repository.listProducts(db, { category: 'Audio' })
    expect(audio.length).toBeGreaterThan(0)
    expect(audio.every((product) => product.category === 'Audio')).toBe(true)

    const ascending = repository.listProducts(db, { sort: 'priceAsc', limit: 5 })
    const prices = ascending.map((product) => product.price)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))

    const searched = repository.listProducts(db, { q: 'headphones' })
    expect(searched.length).toBeGreaterThan(0)
  })

  it('enforces stock limits when adding to cart', () => {
    const db = createDatabase(':memory:')
    repository.addToCart(db, 'session-a', 20, 2)
    expect(repository.getCart(db, 'session-a')).toHaveLength(1)

    expect(() => repository.addToCart(db, 'session-a', 20, 999)).toThrow(/available/)
    expect(() => repository.addToCart(db, 'session-a', 9999, 1)).toThrow(/not found/)
    expect(() => repository.addToCart(db, 'session-a', 1, 0)).toThrow(/positive integer/)
  })

  it('checks out atomically, reduces stock and records events', () => {
    const db = createDatabase(':memory:')
    repository.addToCart(db, 'session-b', 1, 2)
    repository.addToCart(db, 'session-b', 18, 1)
    const stockBefore = repository.getProduct(db, 1).stock

    const order = repository.checkout(db, 'session-b')
    expect(order.total).toBeCloseTo(2 * 189 + 59)
    expect(order.items).toHaveLength(2)
    expect(repository.getCart(db, 'session-b')).toHaveLength(0)
    expect(repository.getProduct(db, 1).stock).toBe(stockBefore - 2)
    expect(repository.getEvents(db, 'session-b').some((event) => event.type === 'purchase')).toBe(true)
    expect(repository.listOrders(db, 'session-b')).toHaveLength(1)
    expect(() => repository.checkout(db, 'session-b')).toThrow(/empty/)
  })
})
