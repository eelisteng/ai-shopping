// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { CartLine, Product } from './types'

const product: Product = {
  id: 1,
  name: 'Aurora Wireless Headphones',
  category: 'Audio',
  price: 189,
  rating: 4.8,
  reviews: 1200,
  tags: ['wireless'],
  description: 'Great headphones',
  stock: 10,
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let cartLines: CartLine[]

beforeEach(() => {
  cartLines = []
  const fetchMock = vi.fn((input: unknown, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    if (url === '/api/products') return Promise.resolve(response({ items: [product], categories: ['Audio'] }))
    if (url === '/api/cart' && method === 'GET') return Promise.resolve(response({ items: cartLines }))
    if (url === '/api/cart' && method === 'POST') {
      const body = JSON.parse(String(init?.body)) as { productId: number; quantity: number }
      cartLines = [{
        productId: body.productId,
        name: product.name,
        price: product.price,
        quantity: body.quantity,
        lineTotal: product.price * body.quantity,
      }]
      return Promise.resolve(response({ items: cartLines }))
    }
    if (url === '/api/cart/1' && method === 'DELETE') {
      cartLines = []
      return Promise.resolve(response({ items: cartLines }))
    }
    if (url === '/api/recommendations') return Promise.resolve(response({ strategy: 'trending', items: [] }))
    if (url === '/api/search') return Promise.resolve(response({ query: 'test', engine: 'bm25-local', items: [product] }))
    if (url === '/api/assistant') {
      return Promise.resolve(response({
        answer: 'I found a top pick: Aurora Wireless Headphones.',
        intent: 'search',
        products: [product],
        engine: 'local',
      }))
    }
    if (url === '/api/checkout') {
      return Promise.resolve(response({
        id: 42,
        sessionId: 'test',
        total: 189,
        createdAt: '2026-01-01',
        items: [],
      }))
    }
    return Promise.resolve(response({ error: 'unexpected request' }, 404))
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('storefront', () => {
  it('loads the catalog from the API', async () => {
    render(<App />)
    expect(await screen.findByText('Aurora Wireless Headphones')).toBeInTheDocument()
    expect(screen.getByText('Explore the store')).toBeInTheDocument()
  })

  it('adds a product to the cart', async () => {
    render(<App />)
    await screen.findByText('Aurora Wireless Headphones')
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    await waitFor(() => expect(screen.getByText(/added to cart/)).toBeInTheDocument())
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('asks the assistant and renders its answer', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Wireless headphones under 200' }))
    expect(await screen.findByText(/I found a top pick/)).toBeInTheDocument()
  })

  it('checks out and shows the order confirmation', async () => {
    render(<App />)
    await screen.findByText('Aurora Wireless Headphones')
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    await waitFor(() => expect(screen.getByText(/added to cart/)).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /^Cart/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Checkout' }))
    expect(await screen.findByText(/Order #42 placed/)).toBeInTheDocument()
  })
})
