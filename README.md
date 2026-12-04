# AI Shop — full-stack AI shopping demo

A runnable, tested storefront with a React frontend, an Express + TypeScript API, and a SQLite database. The "AI" layer is real and deterministic: BM25-style retrieval for search, content-based recommendations from shopping events, and an intent-routing assistant. An OpenAI-compatible LLM adapter is optional and falls back to the local engine.

## Features

- **Smart search** — BM25-style ranking over names, categories, tags and descriptions, with exact-name/category/rating boosts.
- **Personalised recommendations** — category/tag affinity from `view`, `like`, `cart` and `purchase` events; popularity fallback for cold sessions.
- **Shopping assistant** — classifies greetings, search, recommendation, cart and clarification intents; extracts budget constraints (e.g. "under $200"); returns products inline.
- **Storefront** — search, category filters, product cards, assistant chat, cart drawer and checkout confirmation.
- **Real persistence** — SQLite tables for products, cart, orders, order items and events; stock decremented atomically at checkout.
- **One-port production build** — the API also serves the built SPA and handles client-side routing.

## Screenshot

![AI Shop storefront with the local AI engine, shopping assistant and catalog](docs/screenshots/storefront.png)

The main view: plain-language search, the AI assistant panel with prompt suggestions, and the catalog with AI-recommended products.

## Architecture

```
apps/web (React + Vite + TS)  --HTTP /api-->  apps/server (Express + TS)
                                                   |
                                                   +-- ai/  (search, recommend, assistant)
                                                   +-- db/  (schema, seed, repository)
                                                   +-- SQLite file (WAL)
```

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite 6, TypeScript, Vitest + Testing Library |
| Backend | Node 22, Express 4, TypeScript, Zod validation, Vitest + Supertest |
| Database | SQLite via better-sqlite3 (WAL, foreign keys, seeded catalog) |
| Quality | `tsc --noEmit`, ESLint 9 flat config, Vitest, production build |

## Quick start

Requirements: Node.js 20.19+ (22 recommended) and npm 9+.

```bash
cd ai-shopping
npm install
cp .env.example .env       # optional; defaults work without it
npm run dev                # API :4000, Vite dev server :5173
```

Open <http://localhost:5173>. The Vite dev server proxies `/api` to `http://localhost:4000`.

## Quality gates

One command runs every gate in order and fails fast:

```bash
npm run verify
```

| Gate | Command | What it checks |
|---|---|---|
| Types | `npm run typecheck` | Server and web strict TypeScript, including test files |
| Lint | `npm run lint` | ESLint over `apps/` |
| Tests | `npm run test` | Repository, AI engine, HTTP API, API client and UI tests |
| Build | `npm run build` | `tsc` emit for server + Vite production bundle for web |

## Production run (no Docker)

```bash
npm install
npm run build
npm start
# http://localhost:4000  (API + frontend from the same origin)
```

Set `PORT`, `HOST`, `DB_PATH` as needed. `WEB_DIST_PATH` is optional — the server auto-detects `apps/web/dist`.

## Docker deployment

```bash
docker compose up -d --build
docker compose logs -f app
curl http://localhost:4000/api/health
```

The multi-stage `Dockerfile` installs dependencies, builds both workspaces, and runs only the compiled server in a `node:22-slim` image as the unprivileged `node` user. SQLite data lives in the `shop-data` named volume at `/app/data/shop.db`, so it survives container restarts. Compose includes an HTTP healthcheck.

To deploy without Compose:

```bash
docker build -t ai-shopping:latest .
docker run -d --name ai-shopping -p 4000:4000 \
  -v ai-shopping-data:/app/data ai-shopping:latest
```

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address |
| `DB_PATH` | `./data/shop.db` | SQLite file (`:memory:` for tests) |
| `AI_API_KEY` | empty | Enables the optional LLM router; empty = local engine only |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `AI_MODEL` | `gpt-4o-mini` | Model for the optional router |
| `WEB_DIST_PATH` | auto | Override the built SPA directory |

The assistant falls back to the local engine on any LLM timeout, error or malformed response. Tests never need credentials.

## API reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness probe |
| `GET` | `/api/products` | List/filter/sort (`category`, `q`, `sort`, `limit`) + categories |
| `GET` | `/api/products/:id` | Single product |
| `POST` | `/api/search` | `{ query, limit? }` — BM25-ranked results |
| `POST` | `/api/recommendations` | `{ limit? }` — personalised or trending results |
| `POST` | `/api/assistant` | `{ message }` — answer, intent and suggested products |
| `GET` | `/api/cart` | Current cart lines |
| `POST` | `/api/cart` | `{ productId, quantity }` — add/update with stock guard |
| `DELETE` | `/api/cart/:productId` | Remove line |
| `POST` | `/api/checkout` | Atomic order creation, stock decrement, cart clear |
| `GET` | `/api/orders` | Order history for the session |
| `POST` | `/api/events` | `{ productId, type }` — record shopping signals |

All stateful endpoints use the `x-session-id` header (or `?sessionId=`); the browser stores one in `localStorage`. Invalid payloads return `400` with a field-level message; unknown API routes return `404` JSON.

## Project structure

```
apps/server/src/
  ai/{search,recommend,assistant}.ts   AI engine
  db/{index,schema,seed,repository}.ts database layer
  app.ts / index.ts                    Express app and bootstrap
  *.test.ts, ai/*.test.ts, db/*.test.ts
apps/web/src/
  App.tsx, api.ts, types.ts, styles.css
  components/{ProductCard,AssistantPanel,CartDrawer}.tsx
  *.test.ts, *.test.tsx
```

## Notes and limits

- This is a demo catalog (20 seeded products), not a payments system; checkout creates an order record only.
- Sessions are browser-generated IDs, not authenticated accounts.
- The local AI engine is deterministic and offline; optional LLM output is Zod-validated before use.
