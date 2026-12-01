import type { Product, ScoredProduct } from '../types'

interface ProductCardProps {
  product: Product | ScoredProduct
  onAdd: (product: Product) => void
  onAsk: (product: Product) => void
}

export function ProductCard({ product, onAdd, onAsk }: ProductCardProps) {
  const reason = 'reason' in product ? product.reason : undefined

  return (
    <article className="product-card">
      <div className={`product-thumb thumb-${product.category.replace(/\s+/g, '-').toLowerCase()}`}>
        <span className="thumb-mark">{product.name.charAt(0)}</span>
        <span className="thumb-category">{product.category}</span>
      </div>
      <div className="product-body">
        <div className="product-meta">
          <span className="rating">★ {product.rating.toFixed(1)}</span>
          <span className="reviews">{product.reviews.toLocaleString()} reviews</span>
        </div>
        <h3>{product.name}</h3>
        <p className="description">{product.description}</p>
        <div className="tags">
          {product.tags.slice(0, 3).map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
        {reason && <p className="reason">{reason}</p>}
        <div className="card-footer">
          <strong className="price">${product.price.toFixed(2)}</strong>
          <div className="card-actions">
            <button className="button button-ghost" type="button" onClick={() => onAsk(product)}>
              Ask AI
            </button>
            <button className="button button-primary" type="button" onClick={() => onAdd(product)}>
              Add to cart
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
