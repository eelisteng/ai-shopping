import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { api } from './api'
import { AssistantPanel } from './components/AssistantPanel'
import { CartDrawer } from './components/CartDrawer'
import { ProductCard } from './components/ProductCard'
import type { CartLine, ChatMessage, OrderSummary, Product, ScoredProduct } from './types'

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [category, setCategory] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ScoredProduct[] | null>(null)
  const [recommendations, setRecommendations] = useState<ScoredProduct[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [assistantBusy, setAssistantBusy] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [order, setOrder] = useState<OrderSummary | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([api.products(), api.cart(), api.recommendations()])
      .then(([catalog, cartResult, recommendationsResult]) => {
        if (!active) return
        setProducts(catalog.items)
        setCategories(catalog.categories)
        setCart(cartResult.items)
        setRecommendations(recommendationsResult.items)
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not load the store')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visibleProducts = useMemo(() => {
    const base: Product[] = searchResults ?? products
    return category ? base.filter((product) => product.category === category) : base
  }, [searchResults, products, category])

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0)

  async function runSearch(term: string) {
    const trimmed = term.trim()
    setQuery(trimmed)
    if (!trimmed) {
      setSearchResults(null)
      return
    }
    try {
      const result = await api.search(trimmed)
      setSearchResults(result.items)
      setNotice(`${result.items.length} AI match${result.items.length === 1 ? '' : 'es'} for "${trimmed}"`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Search failed')
    }
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    void runSearch(query)
  }

  async function handleAdd(product: Product) {
    try {
      const result = await api.addToCart(product.id)
      setCart(result.items)
      setNotice(`${product.name} added to cart`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update cart')
    }
  }

  async function handleRemove(productId: number) {
    try {
      const result = await api.removeFromCart(productId)
      setCart(result.items)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update cart')
    }
  }

  async function handleCheckout() {
    setCheckoutBusy(true)
    try {
      const placed = await api.checkout()
      setOrder(placed)
      setCart([])
      setCartOpen(false)
      const next = await api.recommendations()
      setRecommendations(next.items)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Checkout failed')
    } finally {
      setCheckoutBusy(false)
    }
  }

  async function sendAssistant(text: string) {
    setMessages((current) => [...current, { role: 'user', text, products: [] }])
    setAssistantBusy(true)
    try {
      const reply = await api.assistant(text)
      setMessages((current) => [
        ...current,
        { role: 'ai', text: reply.answer, products: reply.products },
      ])
    } catch (caught) {
      setMessages((current) => [
        ...current,
        {
          role: 'ai',
          text: caught instanceof Error ? caught.message : 'The assistant is unavailable',
          products: [],
        },
      ])
    } finally {
      setAssistantBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand">
          <span className="brand-mark">A</span>
          <span>
            <strong>AI Shop</strong>
            <small>Smarter shopping, one question away</small>
          </span>
        </div>
        <nav>
          <a href="#catalog">Catalog</a>
          <a href="#assistant">AI assistant</a>
          <button className="button button-primary" type="button" onClick={() => setCartOpen(true)}>
            Cart {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div>
            <span className="eyebrow">Powered by a local AI engine</span>
            <h1>Find the right thing, faster.</h1>
            <p>
              Search with plain language, get recommendations shaped by your activity, and ask a
              shopping assistant that actually sees the catalog.
            </p>
          </div>
          <form className="search-form" onSubmit={handleSearch} role="search">
            <input
              aria-label="Search products"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try: wireless headphones under 200"
            />
            <button className="button button-primary" type="submit">
              Search
            </button>
          </form>
        </section>

        {notice && <p className="notice">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {order && (
          <p className="notice" role="status">
            Order #{order.id} placed — ${order.total.toFixed(2)}. Thanks for shopping!
          </p>
        )}

        <div id="assistant">
          <AssistantPanel
            messages={messages}
            busy={assistantBusy}
            onSend={(text) => void sendAssistant(text)}
            onPickProduct={(name) => void runSearch(name)}
          />
        </div>

        <section className="catalog-section" id="catalog">
          <div className="section-head">
            <div>
              <span className="eyebrow">Catalog</span>
              <h2>{searchResults ? 'AI search results' : 'Explore the store'}</h2>
            </div>
            <div className="chips">
              <button
                className={`chip ${category === null ? 'active' : ''}`}
                type="button"
                onClick={() => setCategory(null)}
              >
                All
              </button>
              {categories.map((name) => (
                <button
                  className={`chip ${category === name ? 'active' : ''}`}
                  type="button"
                  key={name}
                  onClick={() => setCategory(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="muted">Loading catalog…</p>
          ) : visibleProducts.length === 0 ? (
            <p className="muted">No products match this view. Try another search or category.</p>
          ) : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={(item) => void handleAdd(item)}
                  onAsk={(item) => void sendAssistant(`Tell me about ${item.name}`)}
                />
              ))}
            </div>
          )}
        </section>

        {recommendations.length > 0 && (
          <section className="recommendations">
            <div className="section-head">
              <div>
                <span className="eyebrow">Personalised</span>
                <h2>Picked for you</h2>
              </div>
            </div>
            <div className="recommendation-row">
              {recommendations.slice(0, 4).map((product) => (
                <button
                  className="recommendation-card"
                  type="button"
                  key={product.id}
                  onClick={() => void runSearch(product.name)}
                >
                  <strong>{product.name}</strong>
                  <span>{product.reason}</span>
                  <span className="price">${product.price.toFixed(2)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <CartDrawer
        open={cartOpen}
        items={cart}
        busy={checkoutBusy}
        onClose={() => setCartOpen(false)}
        onRemove={(productId) => void handleRemove(productId)}
        onCheckout={() => void handleCheckout()}
      />

    </div>
  )
}
