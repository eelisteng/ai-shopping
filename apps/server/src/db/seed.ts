import type BetterSqlite3 from 'better-sqlite3'

export interface SeedProduct {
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

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 1,
    name: 'Aurora Wireless Headphones',
    category: 'Audio',
    price: 189,
    rating: 4.8,
    reviews: 1243,
    tags: ['wireless', 'noise-cancelling', 'headphones', 'bluetooth', 'travel'],
    description: 'Over-ear headphones with adaptive noise cancelling and 30-hour battery life.',
    stock: 42,
  },
  {
    id: 2,
    name: 'Studio Pro Headphones',
    category: 'Audio',
    price: 329,
    rating: 4.9,
    reviews: 684,
    tags: ['wireless', 'headphones', 'studio', 'noise-cancelling', 'premium'],
    description: 'Reference-grade sound for mixing and focused listening, with a metal headband.',
    stock: 18,
  },
  {
    id: 3,
    name: 'Pocket Bluetooth Speaker',
    category: 'Audio',
    price: 79,
    rating: 4.5,
    reviews: 2310,
    tags: ['wireless', 'speaker', 'bluetooth', 'portable', 'outdoor'],
    description: 'Pocket-sized speaker with surprisingly deep bass and IP67 water resistance.',
    stock: 96,
  },
  {
    id: 4,
    name: 'Echo Mini Speaker',
    category: 'Audio',
    price: 129,
    rating: 4.6,
    reviews: 912,
    tags: ['speaker', 'smart', 'home', 'voice', 'wireless'],
    description: 'Compact smart speaker with room-filling sound and voice control.',
    stock: 54,
  },
  {
    id: 5,
    name: 'Pulse Smartwatch',
    category: 'Wearables',
    price: 249,
    rating: 4.7,
    reviews: 1820,
    tags: ['smartwatch', 'fitness', 'health', 'gps', 'wireless'],
    description: 'Lightweight smartwatch with GPS, ECG and a two-week battery.',
    stock: 37,
  },
  {
    id: 6,
    name: 'Loop Fitness Band',
    category: 'Wearables',
    price: 89,
    rating: 4.3,
    reviews: 3401,
    tags: ['fitness', 'tracker', 'sleep', 'budget', 'health'],
    description: 'An everyday activity band that tracks sleep, steps and heart rate.',
    stock: 120,
  },
  {
    id: 7,
    name: 'Nova Smart Ring',
    category: 'Wearables',
    price: 199,
    rating: 4.4,
    reviews: 456,
    tags: ['ring', 'health', 'sleep', 'charging', 'minimal'],
    description: 'A discreet health ring with a seven-day battery and sleep staging.',
    stock: 25,
  },
  {
    id: 8,
    name: 'SwiftBook Air 13',
    category: 'Laptops',
    price: 999,
    rating: 4.8,
    reviews: 733,
    tags: ['laptop', 'ultrabook', 'light', 'productivity', 'battery'],
    description: 'A 1.1kg ultrabook built for all-day work with a bright 13-inch display.',
    stock: 14,
  },
  {
    id: 9,
    name: 'SwiftBook Pro 16',
    category: 'Laptops',
    price: 1899,
    rating: 4.9,
    reviews: 318,
    tags: ['laptop', 'creator', 'gpu', 'performance', 'video'],
    description: 'High-performance laptop for editing, rendering and demanding creative work.',
    stock: 9,
  },
  {
    id: 10,
    name: 'Flex 14 Chromebook',
    category: 'Laptops',
    price: 429,
    rating: 4.2,
    reviews: 1105,
    tags: ['laptop', 'budget', 'student', 'chrome', 'light'],
    description: 'A simple, fast Chromebook for students and everyday browsing.',
    stock: 61,
  },
  {
    id: 11,
    name: 'Halo Smart Lamp',
    category: 'Smart Home',
    price: 69,
    rating: 4.5,
    reviews: 872,
    tags: ['lamp', 'lighting', 'smart', 'home', 'automation'],
    description: 'Dimmable smart lamp with warm-to-cool light and scene automation.',
    stock: 74,
  },
  {
    id: 12,
    name: 'Thermo Smart Thermostat',
    category: 'Smart Home',
    price: 219,
    rating: 4.6,
    reviews: 520,
    tags: ['thermostat', 'energy', 'smart', 'home', 'saving'],
    description: 'Learns your schedule and cuts heating bills without sacrificing comfort.',
    stock: 31,
  },
  {
    id: 13,
    name: 'GuardCam Indoor',
    category: 'Smart Home',
    price: 119,
    rating: 4.4,
    reviews: 988,
    tags: ['camera', 'security', 'home', 'smart', 'pet'],
    description: 'Indoor security camera with local storage and on-device person detection.',
    stock: 48,
  },
  {
    id: 14,
    name: 'SnapShot Mirrorless',
    category: 'Cameras',
    price: 899,
    rating: 4.7,
    reviews: 402,
    tags: ['camera', 'mirrorless', 'photography', 'travel', 'premium'],
    description: 'A compact mirrorless camera with a 26MP sensor and fast autofocus.',
    stock: 16,
  },
  {
    id: 15,
    name: 'Action Cam 4K',
    category: 'Cameras',
    price: 299,
    rating: 4.5,
    reviews: 1560,
    tags: ['camera', 'action', '4k', 'outdoor', 'waterproof'],
    description: 'Rugged 4K action camera, waterproof to 10m with stabilised video.',
    stock: 39,
  },
  {
    id: 16,
    name: 'Pocket Gimbal',
    category: 'Cameras',
    price: 159,
    rating: 4.3,
    reviews: 631,
    tags: ['gimbal', 'stabilizer', 'video', 'travel', 'phone'],
    description: 'Three-axis phone gimbal that keeps walking shots smooth and cinematic.',
    stock: 43,
  },
  {
    id: 17,
    name: 'Everyday Backpack',
    category: 'Accessories',
    price: 99,
    rating: 4.6,
    reviews: 2044,
    tags: ['backpack', 'bag', 'travel', 'laptop', 'commute'],
    description: 'A 22L commuter backpack with a padded laptop sleeve and weatherproof shell.',
    stock: 82,
  },
  {
    id: 18,
    name: 'GaN 65W Charger',
    category: 'Accessories',
    price: 59,
    rating: 4.7,
    reviews: 2890,
    tags: ['charger', 'usbc', 'fast-charge', 'travel', 'compact'],
    description: 'A tiny dual-port GaN charger that powers a laptop and phone at once.',
    stock: 150,
  },
  {
    id: 19,
    name: 'Cable Organizer Kit',
    category: 'Accessories',
    price: 25,
    rating: 4.2,
    reviews: 715,
    tags: ['cable', 'organizer', 'desk', 'budget', 'home'],
    description: 'Reusable cable clips and straps that tidy any desk or travel bag.',
    stock: 200,
  },
  {
    id: 20,
    name: 'Desk Stand Pro',
    category: 'Accessories',
    price: 45,
    rating: 4.4,
    reviews: 1093,
    tags: ['stand', 'desk', 'laptop', 'ergonomics', 'home'],
    description: 'Adjustable aluminium stand that lifts your laptop to eye level.',
    stock: 110,
  },
]

export function seedProducts(db: BetterSqlite3.Database): void {
  const count = (db.prepare('SELECT COUNT(*) AS count FROM products').get() as { count: number }).count
  if (count > 0) return

  const insert = db.prepare(`
    INSERT INTO products (id, name, category, price, rating, reviews, tags, description, stock)
    VALUES (@id, @name, @category, @price, @rating, @reviews, @tags, @description, @stock)
  `)

  const insertAll = db.transaction((products: SeedProduct[]) => {
    for (const product of products) {
      insert.run({ ...product, tags: JSON.stringify(product.tags) })
    }
  })

  insertAll(SEED_PRODUCTS)
}
