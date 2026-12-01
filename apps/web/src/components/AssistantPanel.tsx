import { useState, type FormEvent } from 'react'
import type { ChatMessage } from '../types'

interface AssistantPanelProps {
  messages: ChatMessage[]
  busy: boolean
  onSend: (message: string) => void
  onPickProduct: (productName: string) => void
}

const SUGGESTIONS = [
  'Wireless headphones under 200',
  'Recommend something for travel',
  'What is in my cart?',
]

export function AssistantPanel({ messages, busy, onSend, onPickProduct }: AssistantPanelProps) {
  const [input, setInput] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = input.trim()
    if (!text || busy) return
    onSend(text)
    setInput('')
  }

  return (
    <section className="assistant-panel" aria-label="AI shopping assistant">
      <div className="assistant-head">
        <div>
          <span className="eyebrow">Shopping assistant</span>
          <h2>Ask AI anything about the store</h2>
        </div>
        <span className="engine-badge">BM25 + intent routing</span>
      </div>

      <div className="chat-log" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-empty">
            Try one of these prompts to get started:
            <div className="suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  className="chip"
                  type="button"
                  key={suggestion}
                  onClick={() => onSend(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div className={`chat-row ${message.role}`} key={`${message.role}-${index}`}>
              <div className="chat-bubble">
                <strong>{message.role === 'ai' ? 'AI Shop' : 'You'}</strong>
                <p>{message.text}</p>
                {message.products.length > 0 && (
                  <div className="chat-products">
                    {message.products.slice(0, 3).map((product) => (
                      <button
                        className="chat-product"
                        type="button"
                        key={product.id}
                        onClick={() => onPickProduct(product.name)}
                      >
                        <span>{product.name}</span>
                        <span>${product.price.toFixed(2)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form className="chat-form" onSubmit={submit}>
        <input
          aria-label="Message the assistant"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="e.g. Find a gift under $100"
          maxLength={500}
        />
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? 'Thinking…' : 'Send'}
        </button>
      </form>
    </section>
  )
}
