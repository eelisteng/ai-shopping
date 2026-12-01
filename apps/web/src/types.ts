export interface Product {
  id: number
  name: string
  category: string
  price: number
  rating: number
  reviews: number
  tags: string[]
  description: string
  stock: number
}

export interface ScoredProduct extends Product {
  score: number
  reason: string
}

export interface CartLine {
  productId: number
  name: string
  price: number
  quantity: number
  lineTotal: number
}

export interface AssistantReply {
  answer: string
  intent: string
  products: Product[]
  engine: 'local' | 'llm'
}

export interface OrderSummary {
  id: number
  sessionId: string
  total: number
  createdAt: string
  items: Array<{ productId: number; name: string; quantity: number; unitPrice: number }>
}

export interface ChatMessage {
  role: 'user' | 'ai'
  text: string
  products: Product[]
}
