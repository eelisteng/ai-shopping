import type { AssistantReply, CartLine, OrderSummary, Product, ScoredProduct } from './types'

const SESSION_KEY = 'ai-shopping-session'

export function getSessionId(): string {
  if (typeof localStorage === 'undefined') return 'demo-session'
  let id = localStorage.getItem(SESSION_KEY)
  if (!id) {
    id = `web-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(SESSION_KEY, id)
  }
  return id
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-session-id': getSessionId(),
      ...(init?.headers ?? {}),
    },
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `Request failed (${response.status})`)
  }
  return (await response.json()) as T
}

export const api = {
  products: () => request<{ items: Product[]; categories: string[] }>('/api/products'),
  search: (query: string) =>
    request<{ query: string; engine: string; items: ScoredProduct[] }>('/api/search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  recommendations: () =>
    request<{ strategy: string; items: ScoredProduct[] }>('/api/recommendations', {
      method: 'POST',
      body: '{}',
    }),
  assistant: (message: string) =>
    request<AssistantReply>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  cart: () => request<{ items: CartLine[] }>('/api/cart'),
  addToCart: (productId: number, quantity = 1) =>
    request<{ items: CartLine[] }>('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    }),
  removeFromCart: (productId: number) =>
    request<{ items: CartLine[] }>(`/api/cart/${productId}`, { method: 'DELETE' }),
  checkout: () => request<OrderSummary>('/api/checkout', { method: 'POST', body: '{}' }),
}
