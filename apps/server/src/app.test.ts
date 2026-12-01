import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { createDatabase } from './db/index.js'

const db = createDatabase(':memory:')
const app = createApp(db, { serveWeb: false })
const session = { 'x-session-id': 'api-test-session' }

describe('HTTP API', () => {
  it('reports health', async () => {
    const response = await request(app).get('/api/health').expect(200)
    expect(response.body.status).toBe('ok')
  })

  it('lists products and categories', async () => {
    const response = await request(app).get('/api/products?category=Audio&sort=priceAsc').expect(200)
    expect(response.body.items.length).toBeGreaterThan(0)
    expect(response.body.items.every((item: { category: string }) => item.category === 'Audio')).toBe(true)
    expect(response.body.categories).toContain('Audio')
  })

  it('rejects invalid assistant payloads with a 400', async () => {
    const response = await request(app).post('/api/assistant').send({ message: '' }).expect(400)
    expect(response.body.error).toContain('message')
  })

  it('serves AI search, recommendations and assistant replies', async () => {
    const search = await request(app).post('/api/search').send({ query: 'smartwatch' }).expect(200)
    expect(search.body.engine).toBe('bm25-local')
    expect(search.body.items[0].name.toLowerCase()).toContain('watch')

    const recommendations = await request(app)
      .post('/api/recommendations')
      .set(session)
      .send({ limit: 3 })
      .expect(200)
    expect(recommendations.body.items).toHaveLength(3)

    const assistant = await request(app)
      .post('/api/assistant')
      .set(session)
      .send({ message: 'recommend something for travel' })
      .expect(200)
    expect(assistant.body.intent).toBe('recommendation')
    expect(assistant.body.products.length).toBeGreaterThan(0)
  })

  it('completes cart → checkout → order retrieval', async () => {
    await request(app).post('/api/cart').set(session).send({ productId: 3, quantity: 2 }).expect(201)
    const cart = await request(app).get('/api/cart').set(session).expect(200)
    expect(cart.body.items[0].lineTotal).toBeCloseTo(158)

    const order = await request(app).post('/api/checkout').set(session).expect(201)
    expect(order.body.total).toBeCloseTo(158)
    expect(order.body.items[0].productId).toBe(3)

    const orders = await request(app).get('/api/orders').set(session).expect(200)
    expect(orders.body.items).toHaveLength(1)

    const emptyCart = await request(app).get('/api/cart').set(session).expect(200)
    expect(emptyCart.body.items).toHaveLength(0)
  })

  it('records events and returns 404 for unknown endpoints', async () => {
    await request(app).post('/api/events').set(session).send({ productId: 1, type: 'view' }).expect(201)
    const response = await request(app).get('/api/does-not-exist').expect(404)
    expect(response.body.error).toBe('Endpoint not found')
  })
})
