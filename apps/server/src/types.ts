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

export interface ProductRow {
  id: number
  name: string
  category: string
  price: number
  rating: number
  reviews: number
  tags: string
  description: string
  stock: number
}

export interface CartLine {
  productId: number
  name: string
  price: number
  quantity: number
  lineTotal: number
}

export interface OrderItem {
  productId: number
  name: string
  quantity: number
  unitPrice: number
}

export interface OrderSummary {
  id: number
  sessionId: string
  total: number
  createdAt: string
  items: OrderItem[]
}

export type EventType = 'view' | 'like' | 'cart' | 'purchase'

export interface UserEvent {
  productId: number
  type: EventType
  createdAt: string
}

export interface ScoredProduct extends Product {
  score: number
  reason: string
}

export type AssistantIntent = 'greeting' | 'search' | 'recommendation' | 'cart' | 'clarify'

export interface AssistantReply {
  answer: string
  intent: AssistantIntent
  products: Product[]
  engine: 'local' | 'llm'
}
