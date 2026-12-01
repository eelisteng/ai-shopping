import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, getSessionId } from './api'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('frontend API client', () => {
  it('sends assistant messages with a session header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      json({ answer: 'Hello', intent: 'greeting', products: [], engine: 'local' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const reply = await api.assistant('hello')
    expect(reply.answer).toBe('Hello')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/assistant')
    expect(JSON.parse(String(init.body))).toEqual({ message: 'hello' })
    expect(String(init.headers && (init.headers as Record<string, string>)['x-session-id'])).toBe(
      getSessionId(),
    )
  })

  it('surfaces server error messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: 'Cart is empty' }, 400)))
    await expect(api.checkout()).rejects.toThrow('Cart is empty')
  })

  it('adds a product with an explicit quantity', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ items: [] }))
    vi.stubGlobal('fetch', fetchMock)
    await api.addToCart(7, 2)
    expect(JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({
      productId: 7,
      quantity: 2,
    })
  })
})
