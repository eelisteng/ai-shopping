import type { CartLine } from '../types'

interface CartDrawerProps {
  open: boolean
  items: CartLine[]
  busy: boolean
  onClose: () => void
  onRemove: (productId: number) => void
  onCheckout: () => void
}

export function CartDrawer({ open, items, busy, onClose, onRemove, onCheckout }: CartDrawerProps) {
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0)

  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`cart-drawer ${open ? 'open' : ''}`} aria-label="Shopping cart" aria-hidden={!open}>
        <div className="drawer-head">
          <h2>Your cart</h2>
          <button className="button button-ghost" type="button" onClick={onClose} aria-label="Close cart">
            Close
          </button>
        </div>

        {items.length === 0 ? (
          <p className="empty-cart">Your cart is empty. Add a product to get started.</p>
        ) : (
          <>
            <ul className="cart-list">
              {items.map((item) => (
                <li key={item.productId}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>
                      {item.quantity} × ${item.price.toFixed(2)}
                    </span>
                  </div>
                  <div className="cart-line-actions">
                    <strong>${item.lineTotal.toFixed(2)}</strong>
                    <button
                      className="button button-ghost"
                      type="button"
                      onClick={() => onRemove(item.productId)}
                      aria-label={`Remove ${item.name}`}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="drawer-footer">
              <div className="total-row">
                <span>Total</span>
                <strong>${total.toFixed(2)}</strong>
              </div>
              <button className="button button-primary full" type="button" onClick={onCheckout} disabled={busy}>
                {busy ? 'Processing…' : 'Checkout'}
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  )
}
