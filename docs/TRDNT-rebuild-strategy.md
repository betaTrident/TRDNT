# TRDNT — Serverless Rebuild Strategy

**Source project:** Rayn Motoparts POS (`K:\Rayn-Motoparts-POS`)  
**Target project:** TRDNT (`K:\TRDNT` / [betaTrident/TRDNT](https://github.com/betaTrident/TRDNT))  
**Document date:** 2026-08-06  
**Approach:** Full feature parity rebuild, MVP-first delivery, fully serverless + PWA

---

## 1. Executive Summary

Rayn Motoparts POS is a mature, single-store motorcycle parts system with a Django REST API on Google Cloud Run, a React SPA on Vercel, and Supabase PostgreSQL as the database. It has 8 well-defined domain apps, 45 application tables, 141 backend tests, offline POS capability via IndexedDB, and a documented permission system with three known business logic gaps.

TRDNT replaces the entire Django + Cloud Run backend with Next.js 15 (App Router) + Supabase (Auth, Postgres, RLS, Edge Functions), deployed entirely on Cloudflare (Pages + Workers via OpenNext). The frontend evolves from a React SPA into a **fully installable Progressive Web App (PWA)** — offline-capable, Lighthouse-optimized, and brand-consistent with the Industrial Atelier design system.

TRDNT is architecturally simpler than Rayn by eliminating an entire infrastructure tier (Django + Cloud Run + Docker + Gunicorn + psycopg2 + SimpleJWT) and replacing it with a single, unified system: Supabase handles auth, data, access control, and atomic operations; Next.js handles rendering and the thin API surface for secrets-holding calls; Cloudflare handles global delivery. The result is fewer moving parts, stronger security, and better performance at zero hosting cost.

**Why Cloudflare, not Vercel:** Vercel's Hobby plan [explicitly prohibits commercial use](https://vercel.com/docs/limits/fair-use-guidelines). A live Motoparts POS is commercial. Cloudflare's free tier allows commercial use with unlimited bandwidth.

---

## 2. Simplified Architecture

### 2.1 The Three-Zone Model

Every request in TRDNT flows through exactly one of three zones. This replaces Rayn's four-tier stack (Browser → Axios → Django REST → Postgres) with a simpler, security-first model:

```
┌─────────────────────────────────────────────────────────────────┐
│  ZONE 1 — BROWSER (public surface)                              │
│  • supabase-js with anon key + user JWT                         │
│  • Only reads data the RLS policy allows for that user          │
│  • Never touches service_role key                               │
│  • IndexedDB for offline catalog + pending sales queue          │
└──────────────────────┬──────────────────────────────────────────┘
                       │ HTTPS
┌──────────────────────▼──────────────────────────────────────────┐
│  ZONE 2 — NEXT.JS EDGE (Cloudflare Workers via OpenNext)        │
│  • Middleware: validates Supabase session, RBAC pre-flight       │
│  • Server Components: SSR reads (catalog, dashboard, reports)   │
│  • Server Actions: simple mutations (create customer, CRUD)     │
│  • Route Handlers (/api/*): atomic ops requiring service_role   │
│    ├─ POST /api/pos/checkout                                     │
│    ├─ POST /api/pos/return                                       │
│    ├─ POST /api/inventory/adjust                                 │
│    ├─ POST /api/purchasing/receive                               │
│    └─ POST /api/pos/verify-pin  (rate-limited)                  │
└──────────────────────┬──────────────────────────────────────────┘
                       │ service_role key (never leaves Zone 2)
┌──────────────────────▼──────────────────────────────────────────┐
│  ZONE 3 — SUPABASE (data + auth + compute)                      │
│  • Auth: session management, custom JWT claims (user_role)      │
│  • Postgres + RLS: row-level enforcement on every table         │
│  • Postgres RPC (SECURITY DEFINER): atomic multi-table ops      │
│  • Edge Functions: PDF generation, receipt QR signing           │
│  • Storage: receipt PDFs, product images                        │
└─────────────────────────────────────────────────────────────────┘
```

**The key simplification:** reads go Browser → Supabase directly (RLS enforces access). Only atomic writes or secret-holding operations touch Zone 2. This eliminates the REST API boilerplate entirely for 80% of the app.

### 2.2 Data Flow by Operation Type

| Operation | Path | Why |
|-----------|------|-----|
| Read catalog, stock, customers, dashboard | Browser → Supabase (anon+JWT, RLS) | No Worker involved; direct, fast |
| Create/edit catalog item, customer, supplier | Next.js Server Action → Supabase (server client) | Validates input server-side before write |
| POS checkout | Browser → `/api/pos/checkout` Route Handler → Postgres RPC | Atomic, needs service_role, idempotent |
| Stock adjust | Browser → `/api/inventory/adjust` → Postgres RPC | Atomic, needs service_role |
| PO receive | Browser → `/api/purchasing/receive` → Postgres RPC | Atomic, weighted avg cost |
| Process return | Browser → `/api/pos/return` → Postgres RPC | Atomic, proportional refund calc |
| Manager PIN verify | Browser → `/api/pos/verify-pin` → Postgres → signed token | Rate-limited, returns HMAC token |
| PDF export | Browser → Supabase Edge Function → Storage | Heavy compute, needs service_role |
| Offline checkout | Browser → IndexedDB queue → sync via Background Sync | Network unavailable path |

### 2.3 Django App → Serverless Mapping

| Rayn Django app | TRDNT equivalent | Simplification gained |
|----------------|-----------------|----------------------|
| `authentication` + SimpleJWT + cookie bridge | Supabase Auth + `profiles` table | Eliminates JWT blacklist, cookie config, Supabase exchange endpoint, dual-mode auth |
| `catalog` ViewSets + serializers | Tables + RLS + Server Actions | Eliminates serializers; Zod validates on server action input |
| `vehicles` | Tables + RLS + Postgres function | No change in data model |
| `inventory` | Tables + RLS + `adjust_stock()` RPC | Signal replaced by Postgres trigger |
| `pos` services + signals | `complete_checkout()` Postgres RPC + Route Handler | One function replaces service + 2 signals |
| `customers` | Tables + RLS + Server Actions | Eliminates serializers |
| `purchasing` | Tables + RLS + `receive_purchase_order()` RPC | One function replaces service |
| `core` (health, rollout, audit, reconciliation) | Seed SQL + Postgres triggers + system page | Rollout flags → env vars; no code needed |

---

## 3. Security Architecture

### 3.1 Trust Boundary Rules (non-negotiable)

These rules apply to every line of code written in TRDNT:

1. **The `service_role` key never leaves Zone 2.** It is a server-only environment variable (`SUPABASE_SERVICE_ROLE_KEY`). It is never in `NEXT_PUBLIC_*`. It is never sent to the browser.
2. **The browser only uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.** These are safe to expose — RLS is the enforcement layer.
3. **RLS is on for every table, always.** There is no table with RLS disabled in production. Disabling RLS is a deployment blocker.
4. **Server Actions and Route Handlers re-validate the session server-side.** They never trust data from the browser payload that could be spoofed (user ID, role, permissions). They call `createServerClient()` and check `auth.getUser()` — not `auth.getSession()`.
5. **RBAC is enforced at two layers: middleware (route) and RLS (data).** UI guards are convenience only.
6. **Atomic operations are Postgres functions, not application-level loops.** A checkout that deducts stock across 5 lines does so in one DB transaction, not 5 sequential calls.
7. **Zod validates at the edge before anything hits the database.** No raw user input reaches a Postgres function.

### 3.2 Auth Architecture

```
User submits credentials
    → Supabase Auth validates (email/password or magic link)
    → auth.sign_in_hook fires → custom_access_token_hook()
        reads profiles.role → embeds user_role claim in JWT
    → Supabase issues access JWT (1 hour) + refresh JWT (7 days, HttpOnly cookie)
    → Next.js middleware reads session via @supabase/ssr
        validates token on every request; refreshes silently if expired
    → Middleware enforces route-level RBAC from user_role claim
    → RLS policies use auth.uid() + auth.jwt()->>'user_role' for data access
```

**Key improvements over Rayn:**
- No Django JWT stack — one token system, one place to manage sessions
- No cookie configuration complexity — Supabase SSR handles it
- No `/api/auth/supabase/exchange/` bridge — Supabase Auth is the only identity layer
- Short-lived access tokens (1 hour vs Rayn's 30 min is fine; refresh is silent)
- Role changes trigger forced re-login (`supabase.auth.signOut()` called by admin action)

**Custom claim hook:**
```sql
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql security definer
set search_path = public as $$
declare
  _role  text;
  _perms text[];
begin
  select p.role, array_agg(rp.permission_key)
  into _role, _perms
  from profiles p
  left join role_permissions rp on rp.role_id = p.role_id
  where p.id = (event->>'user_id')::uuid
  group by p.role;

  return jsonb_set(
    jsonb_set(event, '{claims,user_role}', to_jsonb(coalesce(_role, 'staff'))),
    '{claims,permissions}', to_jsonb(coalesce(_perms, array[]::text[]))
  );
end;
$$;
```

Both `user_role` and `permissions[]` are embedded in the JWT — RLS uses the role claim; the UI hook reads the permissions array. No DB round-trip needed for permission checks in Server Components.

### 3.3 RLS Policy Design

Every table has four policies: `SELECT`, `INSERT`, `UPDATE`, `DELETE`. Pattern:

```sql
-- example: products table
alter table products enable row level security;

-- all authenticated users with products:read can select non-deleted rows
create policy "products_select" on products
  for select using (
    deleted_at is null
    and auth.uid() is not null
    and (
      auth.jwt()->>'user_role' in ('superadmin', 'admin')
      or 'products:read' = any(
        array(select jsonb_array_elements_text(auth.jwt()->'permissions'))
      )
    )
  );

-- cost columns: only admin+ can read cost_price
-- implemented via a view or by checking in the select policy + computed column

-- write operations: admin+ or explicit permission
create policy "products_insert" on products
  for insert with check (
    auth.jwt()->>'user_role' in ('superadmin', 'admin')
    or 'products:write' = any(
      array(select jsonb_array_elements_text(auth.jwt()->'permissions'))
    )
  );
```

**Cost field visibility** (replicating Rayn's `products:cost` gate): Expose a `products_public` view that strips `cost_price` and `avg_cost`, and a `products_full` view for admin+. Supabase-js queries use the appropriate view by role.

**Sensitive tables with stricter policies:**
- `profiles` — users can read/update their own row only; admin+ can read all, superadmin can update others
- `role_permissions` — superadmin can modify any; admin can modify staff role only
- `audit_logs` — `system:audit` permission required; INSERT via trigger only (no user policy)
- `stock_movements` — read-only via RLS (`inventory:read`); writes only through RPC functions

### 3.4 Input Validation Contract

Every mutation point validates input with Zod before anything reaches the database:

```
Browser form → Zod client schema (UX feedback)
    → Server Action or Route Handler receives raw input
    → Zod server schema parsed (throws if invalid → 400)
    → Business logic + Postgres RPC
    → Typed response → client
```

**Shared schema pattern:**
```
lib/
└── schemas/
    ├── checkout.schema.ts      # shared Zod — used by client form + route handler
    ├── catalog.schema.ts
    ├── inventory.schema.ts
    ├── customer.schema.ts
    ├── purchasing.schema.ts
    └── auth.schema.ts
```

All schemas are strict: no `.passthrough()`, no `.any()`. Unknown keys are stripped server-side.

### 3.5 Rate Limiting

Cloudflare's free tier includes basic rate limiting via WAF rules. For app-level limits:

| Endpoint | Limit | Implementation |
|----------|-------|----------------|
| `/api/pos/verify-pin` | 5 req / 15 min / user+IP | Supabase Redis (via Upstash free) or Postgres counter table |
| `/api/pos/checkout` | 30 req / min / session | Cloudflare WAF rule |
| Auth login | 10 req / min / IP | Supabase Auth built-in throttle |
| Password reset | 5 req / hour / email | Supabase Auth built-in throttle |

### 3.6 Manager Override — Cryptographically Bound (closing Rayn's gap)

Rayn's manager PIN verify returned an audit log entry but the subsequent checkout had no proof. TRDNT binds the override token to the specific checkout:

```
1. Staff cashier: discount % > profiles.max_discount_pct for staff
2. Frontend opens manager override modal
3. POST /api/pos/verify-pin { pin, context: 'discount', cart_hash }
    → server verifies PIN (rate-limited)
    → if valid: sign HMAC(cart_hash + timestamp + manager_id, OVERRIDE_SECRET)
    → return { override_token, expires_at }
4. Staff submits checkout with { cart, override_token }
5. complete_checkout() Postgres function:
    → verifies HMAC (5-min TTL, cart_hash match)
    → allows discount above staff ceiling
    → records manager_id in audit_log
    → invalid token → checkout rejected
```

`OVERRIDE_SECRET` is a server-only env var. Cart hash is deterministic (sorted line items + amounts). Token is single-use per checkout.

### 3.7 Environment Variables

| Variable | Zone | Exposed to browser? |
|----------|------|---------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes (safe) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Yes (safe, RLS enforces) |
| `SUPABASE_SERVICE_ROLE_KEY` | Zone 2 only | Never |
| `OVERRIDE_SECRET` | Zone 2 only | Never |
| `RECEIPT_QR_SIGNING_KEY` | Zone 3 Edge Function only | Never |
| `NEXT_PUBLIC_APP_ENV` | Public | Yes |

---

## 4. Performance & Optimization Strategy

### 4.1 Lighthouse Targets

| Metric | Target | Strategy |
|--------|--------|----------|
| Performance | 90+ | RSC, streaming, image opt, font preload |
| Accessibility | 100 | Radix UI primitives, axe-core in CI |
| Best Practices | 95+ | HTTPS, no deprecated APIs, no console errors |
| SEO | 90+ | N/A for auth-gated app (meta on public pages only) |
| PWA | Badge | manifest + SW + installable |
| LCP | < 2.5s | RSC shell + skeleton → streamed data |
| CLS | < 0.1 | Reserved layout space (skeleton dimensions match content) |
| INP | < 200ms | Optimistic UI, no blocking mutations |

### 4.2 Rendering Strategy by Module

| Module | Strategy | Reason |
|--------|----------|--------|
| POS | Client Component + TanStack Query | Realtime cart state, offline path |
| Dashboard | React Server Component + Suspense streaming | Pure data display, no interactivity |
| Catalog list | RSC + Suspense | Server can render full table; client filter local |
| Catalog dialog | Client Component | Form interactivity |
| Inventory stock | RSC + Suspense | Read-heavy |
| Reports | RSC + Suspense | Long-running queries benefit from streaming |
| Customers list | RSC + Suspense | |
| Settings | Client Component | Form with immediate feedback |
| Users/RBAC | Client Component | Matrix interactivity |

**RSC pattern for data pages:**
```tsx
// app/(app)/dashboard/page.tsx — Server Component
import { Suspense } from 'react'
import { DashboardSkeleton } from '@/components/modules/dashboard/skeleton'
import { DashboardContent } from '@/components/modules/dashboard/content'

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />  {/* async RSC — fetches from Supabase server-side */}
    </Suspense>
  )
}
```

### 4.3 Caching Strategy

```
Cloudflare CDN (static assets: JS, CSS, fonts, images)
    └── cache-control: public, max-age=31536000, immutable  (hashed filenames)

Next.js fetch cache (RSC data fetching)
    └── unstable_cache() for shared reads (catalog, reference data)
    └── revalidatePath('/catalog') on catalog mutations
    └── no-cache on POS stock (always fresh)

TanStack Query (client-side)
    └── staleTime: 5 min for catalog, customers, reports
    └── staleTime: 0 for inventory stock, cash session (always refetch)
    └── placeholderData: keepPreviousData for paginated tables

Service Worker (PWA)
    └── precache: app shell (layout, nav, fonts, icons)
    └── stale-while-revalidate: catalog pages
    └── network-first: POS checkout, stock queries
    └── cache-only: IndexedDB catalog when offline
```

### 4.4 Bundle Optimization

```typescript
// next.config.ts
const nextConfig = {
  experimental: {
    // All module-level code in Server Components stays server-side — no client bundle bloat
    serverComponentsExternalPackages: ['@supabase/ssr'],
  },
}
```

**Rules:**
- `'use client'` only on leaves that need interactivity — not on layouts or containers
- Heavy libraries (PDF, chart, QR) are dynamic imports with `ssr: false`
- shadcn/ui components are tree-shakeable by default
- Tailwind 4 purges unused classes at build time
- `next/font` for Inter — eliminates render-blocking font request

```tsx
// lib/fonts.ts
import { Inter } from 'next/font/google'
export const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})
```

### 4.5 Image Optimization

```tsx
// Always use next/image for product images
import Image from 'next/image'

<Image
  src={supabaseStorageUrl}
  alt={product.name}
  width={80}
  height={80}
  loading="lazy"
  sizes="80px"
  quality={80}
/>
```

Cloudflare Polish (free tier) compresses images automatically at the edge. Product images uploaded to Supabase Storage are resized via storage transform URL parameters before display.

### 4.6 Database Query Optimization

**Indexes to create on every table used in list views:**

```sql
-- Catalog: product search (name, sku, barcode)
create index idx_products_name_trgm on products using gin (name gin_trgm_ops);
create index idx_products_sku on products (sku) where deleted_at is null;
create index idx_product_barcodes_lookup on product_barcodes (barcode) where is_active = true;

-- Inventory: stock lookup (most queried)
create index idx_inventory_stock_variant_wh on inventory_stock (product_variant_id, warehouse_id);
create index idx_inventory_low_stock on inventory_stock (qty_on_hand) where qty_on_hand <= reorder_point;

-- POS: transaction history (date range queries)
create index idx_sales_txn_date_status on sales_transactions (transaction_date desc, status);
create index idx_sales_txn_cashier_session on sales_transactions (cashier_id, cash_session_id);
create index idx_sales_txn_offline_id on sales_transactions (offline_id) where offline_id is not null;

-- Reports: aggregation
create index idx_sti_txn_created on sales_transaction_items (sales_transaction_id, created_at);

-- Customers: search by phone (POS customer picker)
create index idx_customers_phone on customers (phone) where deleted_at is null;
create index idx_customers_name_trgm on customers using gin (first_name gin_trgm_ops);

-- Purchasing: PO status
create index idx_po_status_supplier on purchase_orders (status, supplier_id);
```

**Query guidelines:**
- Always filter `deleted_at is null` — covered by partial indexes
- Use `select` column lists — never `select *` in production queries
- Aggregate reports use materialized views or Postgres functions, not ORM joins in Next.js
- `EXPLAIN ANALYZE` every RPC function before shipping to production

### 4.7 PWA / Offline Optimization

The offline POS path is TRDNT's most performance-critical feature. A cashier must be able to sell even with no internet.

**Workbox configuration:**
```javascript
// next.config.ts (next-pwa)
const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      // App shell — cache first
      urlPattern: /^https:\/\/trdnt\.pages\.dev\/((?!api).)*$/,
      handler: 'CacheFirst',
      options: { cacheName: 'trdnt-shell-v1', expiration: { maxEntries: 32 } },
    },
    {
      // Supabase catalog reads — stale while revalidate
      urlPattern: /^https:\/\/.*supabase\.co\/rest\/v1\/(products|categories|product_variants)/,
      handler: 'StaleWhileRevalidate',
      options: { cacheName: 'trdnt-catalog-v1', expiration: { maxAgeSeconds: 3600 } },
    },
    {
      // POS checkout + stock — network first (never serve stale for writes)
      urlPattern: /^https:\/\/trdnt\.pages\.dev\/api\//,
      handler: 'NetworkFirst',
      options: { cacheName: 'trdnt-api-v1', networkTimeoutSeconds: 5 },
    },
  ],
})
```

**IndexedDB stores (preserved from Rayn, upgraded):**
```typescript
// lib/offline/db.ts
const DB_NAME = 'trdnt-pos-offline'
const DB_VERSION = 1

interface TRDNTOfflineDB extends DBSchema {
  products:     { key: string; value: OfflineProduct }
  categories:   { key: string; value: OfflineCategory }
  pendingSales: { key: string; value: PendingSale; indexes: { 'by-created': Date } }
}
```

**Offline sync strategy:**
1. On login: sync catalog to IndexedDB (products + categories + barcodes)
2. POS checkout offline: generate UUID `offline_id` client-side, queue to `pendingSales`
3. On reconnect: Background Sync API fires (Chrome/Android) → `syncPendingSales()`
4. Fallback: `window.addEventListener('online', syncPendingSales)`
5. `complete_checkout()` is idempotent on `offline_id` — duplicate sync is safe

---

## 5. Schema Design

### 5.1 Design Principles

The TRDNT schema evolves Rayn's v2 schema with three improvements:

| Change | Reason |
|--------|--------|
| All PKs → `uuid` (default `gen_random_uuid()`) | Enables offline-generated IDs; Supabase convention |
| No Django framework tables | Removes ~12 tables (auth_group, token_blacklist, django_session, etc.) |
| `auth.users` as canonical user record | Supabase manages identity; `profiles` is the extension table |
| RLS on every table | Auth at DB layer, not application layer |
| Postgres triggers replace Django signals | Atomic by design; no application-layer race conditions |
| `audit_logs` written by Postgres trigger | Cannot be bypassed by application code |

### 5.2 Table Inventory

**auth + RBAC:** `profiles`, `roles`, `permissions`, `role_permissions`  
**Reference:** `brands`, `categories`, `units_of_measure`, `tax_rates`  
**Catalog:** `products`, `product_variants`, `product_barcodes`  
**Vehicles:** `vehicle_makes`, `vehicle_models`, `product_vehicle_fitments`  
**Inventory:** `warehouses`, `inventory_stock`, `stock_movements`, `stock_adjustments`  
**POS:** `cash_sessions`, `sales_transactions`, `sales_transaction_items`, `payment_methods`, `transaction_payments`  
**Returns:** `sales_returns`, `sales_return_items`  
**Receipts:** `receipt_sequences`, `receipts`, `receipt_items`, `receipt_payments`  
**Customers:** `customers`, `customer_addresses`  
**Purchasing:** `suppliers`, `purchase_orders`, `purchase_order_items`, `purchase_receivings`, `purchase_receiving_items`  
**System:** `business_profile`, `audit_logs`

### 5.3 Database Constraints (all enforced at DB level)

```sql
-- Stock never negative
alter table inventory_stock
  add constraint chk_stock_non_negative
  check (qty_on_hand >= 0 and qty_reserved >= 0);

-- One active default tax rate
create unique index uq_active_default_tax_rate
  on tax_rates (is_default)
  where is_default = true and is_active = true and deleted_at is null;

-- Standard tax rate must be > 0; zero/exempt must be 0
alter table tax_rates
  add constraint chk_tax_treatment_rate check (
    (treatment = 'standard' and rate > 0) or
    (treatment in ('zero_rated', 'exempt') and rate = 0)
  );

-- One active default POS warehouse
create unique index uq_default_pos_warehouse
  on warehouses (is_default)
  where is_default = true and is_active = true and is_pos_location = true;

-- PO items cannot be over-received
alter table purchase_order_items
  add constraint chk_received_lte_ordered
  check (qty_received <= qty_ordered);

-- Tax rate range
alter table tax_rates
  add constraint chk_tax_rate_range check (rate >= 0 and rate <= 100);
```

### 5.4 Critical Postgres Functions (Atomic Operations)

These are `SECURITY DEFINER` functions. Route Handlers call them with the service role key. They are the only way to perform multi-table writes.

#### `complete_checkout(payload jsonb) → jsonb`
```
1.  Check idempotency: if offline_id exists → return existing transaction
2.  Lock cash session (status = 'open', cashier match) FOR UPDATE
3.  Validate cart lines (variant active, qty > 0)
4.  Lock inventory_stock rows FOR UPDATE (all variants in one query)
5.  Validate qty_available ≥ requested per line (raise if any fail)
6.  For staff: validate each line discount ≤ profiles.max_discount_pct
        OR override_token valid (HMAC verify, 5-min TTL, cart_hash match)
7.  Generate TXN-YYYYMMDD-#### (retry on conflict, max 5 attempts)
8.  Insert sales_transaction (PENDING)
9.  Insert sales_transaction_items (line totals computed in function)
10. Deduct qty_on_hand per line; insert stock_movements (SALE type)
11. Validate tender ≥ total; non-cash payment must equal total
12. Insert transaction_payments
13. Update sales_transaction → COMPLETED
14. Write audit_log entry
15. Return transaction JSON (for receipt render)
```

#### `adjust_stock(variant_id uuid, warehouse_id uuid, qty_change numeric, reason text, performed_by uuid) → void`
```
1. Lock inventory_stock FOR UPDATE
2. Compute new_qty = qty_on_hand + qty_change
3. Raise if new_qty < 0 ('insufficient_stock')
4. Update qty_on_hand = new_qty
5. Insert stock_adjustment record
6. Insert stock_movement (ADJUSTMENT type)
7. Write audit_log entry
```

#### `receive_purchase_order(po_id uuid, receiving_lines jsonb, received_by uuid) → void`
```
1. Validate PO status not in (CANCELLED, RECEIVED)
2. For each line:
    a. Lock purchase_order_item FOR UPDATE
    b. Validate qty ≤ (qty_ordered - qty_received)
    c. Lock/create inventory_stock FOR UPDATE
    d. Weighted avg cost = (old_qty * old_avg + qty * unit_cost) / new_qty
    e. Update qty_on_hand + avg_cost
    f. Increment po_item.qty_received
    g. Insert stock_movement (PURCHASE_RECEIPT type)
3. Insert purchase_receiving + receiving_items
4. Update PO status: RECEIVED / PARTIALLY_RECEIVED / DRAFT from totals
5. Write audit_log entry
```

#### `process_return(payload jsonb) → jsonb`
```
1. Validate sale status in (COMPLETED, PARTIALLY_REFUNDED)
2. Validate refund_method ∈ original payment methods
3. If cash refund: validate open cash session for performer
4. For each return item:
    a. Validate qty_returned ≤ (qty_original - qty_already_returned)
    b. Compute proportional refund = line_total × qty_returned / qty_original
5. Insert sales_return + sales_return_items
6. If restock: update inventory_stock + insert stock_movement (SALE_RETURN)
7. Update sale status → REFUNDED or PARTIALLY_REFUNDED
8. Write audit_log entry
9. Return return JSON
```

#### `void_transaction(txn_id uuid, reason text, voided_by uuid) → void`
```
1. Validate status = COMPLETED (cannot void already-voided or returned)
2. Validate performer has pos:void permission
3. Restore inventory_stock per line item
4. Insert stock_movements (SALE_VOID type)
5. Update sales_transaction: status = VOIDED, voided_at, voided_by, void_reason
6. Write audit_log entry
```

---

## 6. Technology Stack

| Layer | Technology | Free tier |
|-------|-----------|-----------|
| Framework | Next.js 15 (App Router, strict TypeScript) | — |
| UI | Tailwind 4 + shadcn/ui + Radix UI | — |
| Forms | react-hook-form + zod (shared client/server schemas) | — |
| Server state | TanStack Query v5 | — |
| Auth | Supabase Auth (`@supabase/ssr`) | Supabase Free |
| Database | Supabase Postgres + RLS | Supabase Free (~500 MB) |
| Edge Functions | Supabase Edge Functions (Deno) | Supabase Free (500k/month) |
| Storage | Supabase Storage | Supabase Free (1 GB) |
| Hosting | Cloudflare Pages + Workers (OpenNext) | Cloudflare Free (unlimited BW) |
| PWA | next-pwa (Workbox) | — |
| Offline DB | idb (IndexedDB typed wrapper) | — |
| Fonts | next/font/google (Inter) | — |
| Testing | Vitest (unit + integration), Playwright (E2E) | — |
| CI/CD | GitHub Actions | GitHub Free (2,000 min/month) |
| Design | Industrial Atelier (Racing Orange #FF5722, Inter, 2–8px radius) | — |

---

## 7. Repository Structure

```
K:/TRDNT/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── callback/route.ts           # Supabase auth callback
│   ├── (app)/
│   │   ├── layout.tsx                  # MainLayout (auth-gated, RSC)
│   │   ├── dashboard/page.tsx          # RSC + Suspense
│   │   ├── pos/page.tsx                # Client Component (cart state)
│   │   ├── catalog/page.tsx            # RSC + Suspense
│   │   ├── inventory/page.tsx          # RSC + Suspense
│   │   ├── customers/page.tsx          # RSC + Suspense
│   │   ├── transactions/page.tsx       # RSC + Suspense
│   │   ├── returns/page.tsx            # RSC + Suspense
│   │   ├── reports/page.tsx            # RSC + Suspense (streaming)
│   │   ├── purchasing/page.tsx         # RSC + Suspense
│   │   ├── settings/page.tsx           # Client Component
│   │   ├── users/page.tsx              # Client Component (RBAC matrix)
│   │   └── system/page.tsx             # RSC (superadmin only)
│   └── api/                            # Route Handlers — service_role only
│       ├── pos/
│       │   ├── checkout/route.ts
│       │   ├── return/route.ts
│       │   └── verify-pin/route.ts
│       ├── inventory/
│       │   └── adjust/route.ts
│       └── purchasing/
│           └── receive/route.ts
├── components/
│   ├── ui/                             # shadcn/ui primitives
│   ├── layout/                         # MainLayout, Sidebar, Header
│   └── modules/                        # Domain modules
│       ├── pos/
│       ├── catalog/
│       ├── inventory/
│       ├── purchasing/
│       ├── customers/
│       ├── returns/
│       ├── reports/
│       ├── transactions/
│       ├── settings/
│       ├── users/
│       └── system/
├── hooks/
│   └── modules/                        # usePos, useCatalog, useInventory, etc.
├── lib/
│   ├── supabase/
│   │   ├── client.ts                   # Browser supabase-js (anon key)
│   │   ├── server.ts                   # Server client (service role, Zone 2 only)
│   │   └── middleware.ts               # Session refresh helper
│   ├── offline/
│   │   ├── db.ts                       # idb schema + typed DB
│   │   ├── sync.ts                     # syncPendingSales()
│   │   └── catalog.ts                  # syncCatalogForOffline()
│   ├── schemas/                        # Shared Zod schemas (client + server)
│   │   ├── checkout.schema.ts
│   │   ├── catalog.schema.ts
│   │   ├── inventory.schema.ts
│   │   ├── customer.schema.ts
│   │   ├── purchasing.schema.ts
│   │   └── auth.schema.ts
│   ├── permissions.ts                  # usePermissions hook + hasPermission util
│   └── override-token.ts               # HMAC sign/verify for manager override
├── services/
│   └── modules/                        # Typed Supabase query functions
│       ├── catalog.service.ts
│       ├── inventory.service.ts
│       ├── pos.service.ts
│       ├── customers.service.ts
│       └── ...
├── supabase/
│   ├── migrations/
│   │   ├── 0001_auth_rbac.sql
│   │   ├── 0002_reference_data.sql
│   │   ├── 0003_catalog.sql
│   │   ├── 0004_vehicles.sql
│   │   ├── 0005_inventory.sql
│   │   ├── 0006_pos.sql
│   │   ├── 0007_customers.sql
│   │   ├── 0008_purchasing.sql
│   │   ├── 0009_rls_policies.sql
│   │   ├── 0010_rpc_functions.sql
│   │   └── 0011_triggers_audit.sql
│   ├── functions/
│   │   ├── generate-pdf/index.ts       # Receipt + report PDF
│   │   └── sign-receipt-qr/index.ts    # HMAC QR signing
│   └── seed.sql                        # RBAC seed + reference data
├── public/
│   ├── manifest.json
│   └── icons/
│       ├── icon-192.png
│       ├── icon-512.png
│       └── icon-512-maskable.png
├── middleware.ts                        # Auth + RBAC route protection
├── wrangler.toml
├── next.config.ts
├── .env.example
└── docs/
    └── TRDNT-rebuild-strategy.md
```

---

## 8. Delivery Phases (MVP → Full Parity)

### Phase 0 — Foundation (Week 1)
**Goal:** Deployable shell with auth, all security primitives in place.

- Init Next.js 15 (App Router, strict TypeScript, Tailwind 4, ESLint + Prettier)
- Add OpenNext (`@cloudflare/next-on-pages`) + `wrangler.toml`
- Add `next-pwa` (Workbox); `manifest.json` + PWA icons; verify installable
- `next/font` Inter setup; Industrial Atelier CSS variables ported from Rayn `index.css`
- Supabase CLI init; connect fresh free project; `supabase/migrations/` from day 1
- Migration `0001`: `profiles`, `roles`, `permissions`, `role_permissions`, auth claim hook
- Migration seed: 30 permission strings, 3 roles, 5 payment methods, MAIN warehouse, 2 tax rates
- `middleware.ts`: session validation → role-based redirect
- Login page (email/password; magic link optional)
- Protected app shell: sidebar + header + `<Outlet />` pattern via layout RSC
- GitHub Actions: `tsc --noEmit` + ESLint + Cloudflare Pages deploy on push to `main`
- `.env.example` with all required variables documented

### Phase 1 — Auth + RBAC (Week 1–2)
**Goal:** All 3 roles functional; admin can manage users.

- All 30 permission strings seeded + RLS policies for profiles/roles
- `usePermissions()` hook reading JWT claims (no DB round-trip)
- `PermissionGuard` component; role-aware nav items
- User management: invite via Supabase, deactivate (soft delete `profiles.deleted_at`), reset password
- Manager PIN: `profiles.manager_pin_hash`; set/reset via Route Handler (server-hashed)
- `/api/pos/verify-pin` Route Handler: rate limit (5/15min), HMAC token response
- `lib/override-token.ts`: sign + verify manager override token
- Settings: profile edit, change password, manager PIN management

### Phase 2 — Catalog + Vehicles + Inventory (Week 2–3)
**Goal:** Admin can manage full catalog and see live stock.

- Migrations `0002–0005`: reference data, catalog, vehicles, inventory tables
- RLS policies for all catalog + inventory tables
- `adjust_stock()` RPC
- Postgres trigger: variant insert → create `inventory_stock` row in MAIN warehouse
- Brands, categories, tax rates, UOM CRUD (Server Actions + Zod schemas)
- Product + variant + barcode CRUD; cost field gated by `products:cost` in RLS view
- Vehicle makes/models/fitments (seed-only first; admin CRUD in Phase 7)
- Inventory stock view + stock movement ledger
- IndexedDB catalog sync on login (`syncCatalogForOffline()`)
- `pg_trgm` extension + trigram indexes for product name/customer phone search

### Phase 3 — POS Core — MVP Complete (Week 3–4)
**Goal:** Cashier can sell parts; inventory updates correctly; PWA is installable and works offline.

- POS product/barcode search (live via Supabase + fallback to IndexedDB)
- Cart state (`usePosCart` hook — same pattern as Rayn)
- Line discount + manager override modal (frontend gates on `max_discount_pct`; Route Handler verifies and issues token)
- Cash session open/close (`cash_sessions` table + open/close Server Actions)
- `complete_checkout()` Postgres function (full implementation per §5.4)
- Offline checkout queue → `pendingSales` IndexedDB → Background Sync on reconnect
- Vehicle fitment lookup in POS product search
- Receipt view (browser print); receipt data from `complete_checkout()` return value
- `void_transaction()` RPC + admin-only void UI

**MVP definition of done:** Cashier installs TRDNT as PWA on phone, opens cash session, searches a part by barcode or name offline, adds to cart, applies a discount (with manager override if needed), checks out, sees receipt, closes session — all correct even with no internet during checkout.

### Phase 4 — Customers (Week 4)
- `customers` + `customer_addresses` tables + RLS
- Customer CRUD (Server Actions)
- Auto-code generation (`CUST-####`) via Postgres function
- POS customer picker (search by name/phone)
- Customer transaction history view

### Phase 5 — Purchasing (Week 5)
- `suppliers` + PO tables + RLS
- Supplier CRUD
- Purchase order create/submit/cancel
- `receive_purchase_order()` RPC (full implementation per §5.4)
- PO status view + receiving UI

### Phase 6 — Returns + Transactions + Reports (Week 6–7)
- `process_return()` RPC + UI (restock toggle, cash refund requires open session)
- Transaction list + filters + detail drawer
- Dashboard KPIs (RSC + Suspense streaming): sales today, top sellers, low stock, cash sessions
- Reports: date-range filter, CSV export; PDF via Supabase Edge Function

### Phase 7 — Admin Parity + System (Week 7–8)
- Users module: full user table, role matrix, invite, deactivate, reset
- Role permissions matrix (edit staff permissions; staff role only mutable)
- Audit log viewer (read-only, `system:audit` permission required)
- Business profile settings (receipt header/footer, BIR accreditation)
- Tax rate management (CRUD with treatment/rate constraints)
- Vehicle makes/models/fitments admin CRUD
- System health page: DB connectivity, RLS enabled check, default warehouse check
- Reconciliation: payment totals vs sales totals, stock movement vs stock snapshot

### Phase 8 — Hardening + Production (Week 8–9)
- Playwright smoke: install → login → open session → sell (online + offline) → return → reconcile
- RLS negative tests: staff cannot read cost, cannot access purchasing, cannot update users
- Concurrency test: two concurrent checkouts for same last-in-stock variant (only one succeeds)
- Lighthouse CI: block deploy if Performance < 85 or Accessibility < 95
- `axe-core` a11y scan in Vitest
- Seed script: ~50 demo parts (motor oil, spark plugs, brake pads, chain kits, filters)
- Supabase project PITR backup enabled (paid add-on — defer to when needed)
- Production Cloudflare project + custom domain + SSL
- Cloudflare WAF rate limit rules for `/api/*`

---

## 9. Business Logic Gaps Closed

Rayn had three known enforcement gaps. TRDNT closes all three at the Postgres level:

| Gap | Rayn | TRDNT |
|-----|------|-------|
| `max_discount_pct` not server-enforced | Frontend-only; any payload accepted | `complete_checkout()` rejects discounts above staff ceiling unless `override_token` is valid |
| Manager override not bound to checkout | Audit log only; no cryptographic link | Route Handler signs HMAC token with `cart_hash`; checkout function verifies before proceeding |
| Void API missing | Models exist, no endpoint | `void_transaction()` RPC; `pos:void` permission required; restores stock atomically |

---

## 10. Free Tier Sustainability

| Resource | Free limit | TRDNT usage (single store) | Headroom |
|----------|-----------|---------------------------|----------|
| Supabase Postgres | ~500 MB | 50–80 MB/year (catalog + ledgers) | 6–10 years |
| Supabase Auth | Unlimited MAU | < 20 staff | ∞ |
| Supabase Edge Functions | 500k/month | < 1k/month (PDF on demand) | 500× |
| Supabase Storage | 1 GB | Receipt PDFs + product images | > 1 year |
| Cloudflare Workers | 100k req/day | ~1,500/day (500 sales × 3) | 67× |
| Cloudflare Bandwidth | Unlimited | — | ∞ |
| GitHub Actions | 2,000 min/month | ~100 min (20 deploys × 5 min) | 20× |

**Efficiency rules:**
1. Reads go Browser → Supabase directly (no Worker in the path)
2. Workers only handle atomic writes and secret-holding calls
3. PDF generation in Supabase Edge Functions (not Workers — larger compute budget, separate limit)
4. Monitor Supabase DB size quarterly; archive stock movements older than 2 years if needed
5. Cloudflare free WAF handles rate limiting (no paid add-on needed)

---

## 11. Key Risks and Mitigations

| Risk | Likelihood | Mitigation |
|------|-----------|------------|
| OpenNext + Next.js 15 compatibility gap | Medium | Lock Next.js version in `package.json`; test Cloudflare deploy in Phase 0 before writing features; static export fallback if needed |
| RLS policy performance on large result sets | Medium | Partial indexes on all `deleted_at` + `is_active` columns; `EXPLAIN ANALYZE` all list queries; use RSC for reads (server-side session avoids JWT decode overhead in browser) |
| Offline sync conflict (two cashiers, same last unit) | Medium | `complete_checkout()` rejects at Postgres level; frontend shows toast with retry; `offline_id` prevents double-submission |
| Supabase JWT claims stale after role change | Low | Force `supabase.auth.signOut()` when admin changes a user's role; short session TTL (1h access token) limits exposure window |
| Cloudflare Worker CPU limit (10ms free tier) | Low | All compute is inside Postgres RPCs; Workers just proxy + validate input; typical Worker execution < 2ms |
| Supabase DB size hitting 500 MB free limit | Low (years away) | Archive `stock_movements` rows older than 2 years to a compressed archive table or export to CSV |
| `pg_trgm` extension not enabled on Supabase free | Low | Enable via `create extension pg_trgm;` in migration; Supabase supports it on free tier |

---

## 12. Rayn Reference Map

| TRDNT module | Backend oracle (Rayn) | Frontend oracle (Rayn) |
|-------------|----------------------|-----------------------|
| Auth/RBAC | `authentication/models.py`, `rbac.py`, `core/rbac_policy.py` | `AuthContext.tsx`, `guards/`, `usePermissions.ts` |
| Catalog | `catalog/models.py`, `catalog/views.py`, `catalog/signals.py` | `components/modules/catalog/` |
| Inventory | `inventory/models.py`, `inventory/views.py` | `components/modules/inventory/` |
| POS | `pos/services.py`, `pos/signals.py`, `pos/views/checkout.py` | `components/modules/pos/`, `hooks/usePosCheckout.ts`, `lib/offlineDb.ts` |
| Customers | `customers/models.py`, `customers/views.py` | `components/modules/customers/` |
| Purchasing | `purchasing/services.py`, `purchasing/models.py` | `components/modules/purchasing/` |
| Returns | `pos/services.py::process_sale_return` | `components/modules/returns/` |
| Reports | `pos/views/` dashboard endpoint | `components/modules/reports/` |
| Offline | `pos/signals.py` (deduct logic) | `lib/offlineDb.ts`, `lib/offlineSync.ts` |
| Design | `docs/DESIGN.md` | `apps/web/src/index.css`, `lib/theme-registry.ts` |
| Tests / behavior oracle | `pos/tests.py`, `purchasing/tests.py`, `authentication/tests.py` | — |

**Permission vocabulary (must match exactly):**  
`products:read` `products:write` `products:delete` `products:pricing` `products:cost`  
`tax_rates:read` `tax_rates:write`  
`inventory:read` `inventory:adjust`  
`pos:sell` `pos:void`  
`returns:create` `returns:approve`  
`receipts:read` `receipts:issue`  
`customers:read` `customers:write`  
`reports:read` `reports:export`  
`settings:read` `settings:write`  
`users:read` `users:create` `users:update` `users:deactivate` `users:reset_password`  
`roles:read` `roles:update_permissions`  
`system:manage_admins` `system:audit`

---

## 13. Next Actions

1. Create fresh Supabase free project → record `SUPABASE_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`
2. Scaffold Next.js 15 + OpenNext + next-pwa in `K:\TRDNT`
3. Write `supabase/migrations/0001_auth_rbac.sql` (profiles, roles, permissions, role_permissions, claim hook)
4. Verify Cloudflare Pages deploy on empty shell (`wrangler pages deploy`)
5. Port Industrial Atelier CSS variables to `app/globals.css`
6. Begin Phase 0 sprint — target: installable PWA shell with working login in 1 week
