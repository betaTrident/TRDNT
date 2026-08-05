# TRDNT — Serverless Rebuild Strategy

**Source project:** Rayn Motoparts POS (`K:\Rayn-Motoparts-POS`)  
**Target project:** TRDNT (`K:\TRDNT` / [betaTrident/TRDNT](https://github.com/betaTrident/TRDNT))  
**Document date:** 2026-08-06  
**Approach:** Full feature parity rebuild, MVP-first delivery, fully serverless + PWA

---

## 1. Executive Summary

Rayn Motoparts POS is a mature, single-store motorcycle parts system with a Django REST API on Google Cloud Run, a React SPA on Vercel, and Supabase PostgreSQL as the database. It has 8 well-defined domain apps, 45 application tables, 141 backend tests, offline POS capability via IndexedDB, and a well-documented permission system.

TRDNT replaces the entire Django + Cloud Run backend with Next.js (App Router) + Supabase (Auth, Postgres, RLS, Edge Functions), deployed entirely on Cloudflare (Pages + Workers via OpenNext). The frontend evolves from a React SPA into a **Progressive Web App (PWA)** — fully installable, offline-capable, and brand-consistent with the Industrial Atelier design system.

**Why this is achievable on fully free tiers:**
- Supabase Free: Auth, Postgres (~500 MB), Edge Functions, Storage — sufficient for a single-store POS
- Cloudflare Free: Unlimited bandwidth, 100k Worker requests/day, commercial use allowed
- Vercel Hobby is explicitly non-commercial — a live Motoparts POS cannot legally run on it

**Why Next.js over a plain React SPA:**
- Server Components + Server Actions replace Django REST endpoints natively
- API routes serve as the Edge Function layer for atomic, secret-holding operations
- Next.js PWA (`next-pwa` or custom SW) is the fastest path to installability
- Single deploy target (Cloudflare) — no split frontend/backend hosting

---

## 2. Current Architecture Analysis

### 2.1 Frontend (Rayn)

| Dimension | Current state |
|-----------|--------------|
| Framework | React 19 + Vite 7, SPA |
| Routing | React Router 7, lazy-loaded, role/permission guards |
| Modules | 17 domain modules (catalog, POS, inventory, purchasing, customers, transactions, returns, reports, settings, users, vehicles, receipts, dashboard, 4 system modules) |
| State | TanStack Query (server), AuthContext + localStorage/sessionStorage (auth), IndexedDB (offline catalog + pending sales) |
| Forms | RHF + Zod on auth/customers/returns; local `useState` on most dialogs |
| API | Axios, `VITE_API_BASE_URL`, Bearer token + HttpOnly refresh cookie |
| Offline | Service worker (cache-first shell), IndexedDB (`rayn-pos-offline`: products, categories, pendingSales), online/reconnect sync |
| PWA gap | SW registered, offline-ready, but **no web app manifest** — not installable |
| Design | Industrial Atelier: Racing Orange `#FF5722`, Inter, 2–8px radius, 7 themes, Tailwind 4 CSS variables |

### 2.2 Backend (Rayn)

| Dimension | Current state |
|-----------|--------------|
| Framework | Django 6 + DRF + SimpleJWT + psycopg2 |
| Apps | authentication, catalog, vehicles, inventory, pos, customers, purchasing, core |
| Auth | JWT access (30 min) in JSON body, refresh in HttpOnly cookie; optional Supabase bridge via `/api/auth/supabase/exchange/` |
| RBAC | 3 roles (superadmin, admin, staff), 30 permission strings, admin/superadmin static, staff DB-mutable |
| Atomic ops | `select_for_update` in checkout, PO receiving, stock adjust — all synchronous, no Celery |
| Signals | Variant create → stock row; sale item create → stock deduct; return item create → stock restore |
| Gaps | Void API unimplemented; `max_discount_pct` not server-enforced; manager PIN not cryptographically bound to checkout |
| Tests | 141 backend tests; no concurrency regression tests; no void/receipt/discount ceiling tests |

### 2.3 Database (Rayn)

| Dimension | Current state |
|-----------|--------------|
| DB | Supabase PostgreSQL (prod) |
| Tables | ~45 application tables + Django/JWT framework tables |
| Patterns | Soft delete (`deleted_at`), immutable ledgers (stock_movements, supplier_cost_history), check constraints (stock ≥ 0, tax logic), partial unique indexes (one active default tax rate, one default POS warehouse) |
| Schema unit | **Product variant** (not product header) is the stock unit, barcode lookup unit, and sale line unit |
| Migrations | 36 across 8 apps; schema is at v2 post-cleanup (deprecated tables dropped) |

---

## 3. Serverless Architecture Design

### 3.1 Target Stack

```
Browser / PWA
    └── Next.js App Router (Cloudflare Workers via OpenNext)
            ├── React Server Components  → read-heavy pages (catalog, reports, dashboard)
            ├── Server Actions           → form mutations with server-side validation
            ├── Route Handlers (/api/*)  → atomic RPC calls (checkout, receiving, adjust)
            └── Middleware               → auth session check, RBAC pre-flight
                    │
                    ├── Supabase Auth    → session management (JWT, magic link, OAuth)
                    ├── Supabase Postgres → all application data
                    │     ├── RLS policies → enforce ownership + role-based data access
                    │     └── Postgres functions (RPC) → atomic multi-table operations
                    ├── Supabase Edge Functions → heavy/secret ops (PDF export, receipt QR, sync)
                    └── Supabase Storage → receipt PDFs, product images, report exports
```

### 3.2 Django App → Serverless Mapping

| Rayn Django app | TRDNT serverless equivalent | Notes |
|----------------|-----------------------------|-------|
| `authentication` | Supabase Auth + `profiles` + `roles` + `permissions` + `role_permissions` tables + RLS | Drop Django JWT; Supabase session is the only token. RBAC tables stay identical. |
| `catalog` | Tables + RLS + Server Actions | Variant-as-stock-unit preserved. Pricing/cost gated by RLS column grants or RPC. |
| `vehicles` | Tables + RLS | Fitment POS lookup → Postgres function |
| `inventory` | Tables + RLS + Postgres RPC (`adjust_stock`) | Immutable `stock_movements` ledger preserved. Adjust is atomic RPC. |
| `pos` | Postgres RPC (`complete_checkout`) + Next.js Route Handler | **Most critical**: must be one DB transaction. |
| `customers` | Tables + RLS + Server Actions | Auto-code generation in Postgres function or trigger |
| `purchasing` | Tables + RLS + Postgres RPC (`receive_purchase_order`) | Weighted avg cost + stock movement in one function |
| `core` | Seed SQL + Supabase advisors + Edge Function (health check) | Rollout flags → env vars. Audit log → Postgres trigger or RPC. |

### 3.3 Auth Architecture (replacing Django JWT + Supabase bridge)

Rayn used Django as the primary identity system with Supabase as optional bridge. TRDNT flips this: **Supabase Auth is the only identity layer**.

```
User login (email/password or magic link)
    → Supabase Auth issues JWT (access + refresh)
    → Next.js middleware validates session via @supabase/ssr
    → RLS policies use auth.uid() and custom claims for role
    → Server Actions / Route Handlers trust session, never raw frontend claims
```

**Custom claims for RBAC:**

Supabase allows injecting custom JWT claims via a database hook or Edge Function. The `role` claim (superadmin/admin/staff) is set at login from the `profiles` table and used by both RLS policies and server-side code.

```sql
-- auth hook: set role claim on sign-in
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql as $$
declare _role text;
begin
  select role into _role from public.profiles where id = (event->>'user_id')::uuid;
  return jsonb_set(event, '{claims,user_role}', to_jsonb(_role));
end;
$$;
```

### 3.4 RBAC Architecture

Preserve the exact 30-permission-string vocabulary from Rayn (`products:read`, `pos:sell`, etc.). Map to TRDNT serverless:

| Layer | Enforcement mechanism |
|-------|-----------------------|
| Route access | Next.js middleware checks `user_role` claim |
| UI visibility | `usePermissions()` hook reads profile/claims — same pattern as Rayn |
| Data reads | RLS `USING` policies: `auth.jwt()->>'user_role' = 'admin'` |
| Data writes | RLS `WITH CHECK` + Postgres RPC `SECURITY DEFINER` functions |
| Atomic ops | Route Handlers call Postgres functions with `service_role` key (never exposed to browser) |

**Staff permission mutability:** `role_permissions` table preserved; a `get_effective_permissions(user_id)` Postgres function replaces Django's `get_effective_permission_keys()`.

### 3.5 Critical Atomic Operations (must be Postgres functions)

These operations were `select_for_update` atomic in Django. In TRDNT they become `SECURITY DEFINER` Postgres functions called from Route Handlers with the service role key:

#### `complete_checkout(payload jsonb) → jsonb`
```
1. Lock cash session (status = 'open', cashier_id match)
2. Lock product_variant rows (FOR UPDATE)
3. Lock inventory_stock rows (FOR UPDATE)
4. Validate qty_available ≥ requested per line
5. Generate TXN-YYYYMMDD-#### with retry on conflict
6. Insert sales_transaction (PENDING)
7. Insert sales_transaction_items (triggers stock deduct via trigger or inline SQL)
8. Deduct stock + insert stock_movements (SALE)
9. Validate tender ≥ total; non-cash must equal total
10. Insert transaction_payments
11. Update sales_transaction → COMPLETED
12. Idempotent: if offline_id already exists, return existing (200)
```

#### `adjust_stock(variant_id, warehouse_id, qty_change, reason, performed_by) → void`
```
1. Lock inventory_stock FOR UPDATE
2. Raise if result < 0
3. Update qty_on_hand
4. Insert stock_adjustment + stock_movement (ADJUSTMENT)
```

#### `receive_purchase_order(po_id, receiving_lines jsonb, received_by) → void`
```
1. Validate PO not CANCELLED or RECEIVED
2. Per line: lock PO item; validate qty ≤ remaining
3. Lock/create inventory_stock FOR UPDATE
4. Weighted avg cost: (old_qty * old_avg + qty * unit_cost) / new_qty
5. Update qty_on_hand + avg_cost
6. Increment po_item.qty_received
7. Insert stock_movement (PURCHASE_RECEIPT)
8. Update PO status from totals
```

#### `process_return(return_payload jsonb) → jsonb`
```
1. Validate sale is COMPLETED or PARTIALLY_REFUNDED
2. Validate refund_method ⊆ original payment methods
3. Cash refund requires open cash session for performer
4. Per item: validate qty ≤ remaining returnable
5. Calculate proportional refund amount
6. Insert sales_return + sales_return_items
7. If restock: update inventory_stock + insert SALE_RETURN movement
8. Update sale status → REFUNDED or PARTIALLY_REFUNDED
```

### 3.6 PWA Architecture

TRDNT completes what Rayn started — adding the missing manifest and making the app fully installable.

| PWA Capability | Rayn status | TRDNT implementation |
|----------------|-------------|----------------------|
| Service Worker | Partial (cache-first shell) | `next-pwa` (Workbox) — precache shell, stale-while-revalidate for catalog |
| Web App Manifest | Missing | `/public/manifest.json` — `display: standalone`, icons, theme color `#FF5722` |
| Installability | No | Yes — manifest + HTTPS (Cloudflare) + SW |
| IndexedDB offline catalog | Yes | Preserved — `idb` library, same stores: `products`, `categories`, `pendingSales` |
| Offline POS checkout | Yes (queued) | Preserved — queue to IndexedDB, sync on reconnect |
| Background sync | Manual (online listener) | Upgrade to Background Sync API where supported; fallback to online listener |
| Push notifications | No | Optional Phase 7 — low-stock alerts |
| App shell | Implicit | Explicit App Shell via Next.js layout caching strategy |

**Manifest target:**
```json
{
  "name": "TRDNT Motoparts POS",
  "short_name": "TRDNT",
  "display": "standalone",
  "start_url": "/",
  "background_color": "#0a0a0a",
  "theme_color": "#FF5722",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

---

## 4. Schema Design (TRDNT Postgres)

The TRDNT schema is a direct evolution of the Rayn v2 schema, rewritten without Django migration baggage. Key changes:

| Change | Reason |
|--------|--------|
| `id` columns → `uuid` (gen_random_uuid()) | Supabase convention; enables offline-generated IDs |
| No Django framework tables | No `auth_group`, `django_session`, `token_blacklist`, etc. |
| `auth.users` as user table | Supabase manages the user record; `profiles` extends it |
| RLS on every table | Auth at DB layer, not application layer |
| Triggers replace signals | `after insert on sales_transaction_items → deduct_stock_trigger()` |
| `audit_log` → Postgres trigger | On INSERT/UPDATE/DELETE for key tables |

### Core table groups (all with `uuid` PKs, `created_at`, `updated_at`)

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

### Key invariants preserved as DB constraints

```sql
-- stock never negative
alter table inventory_stock
  add constraint chk_stock_non_negative check (qty_on_hand >= 0 and qty_reserved >= 0);

-- one active default tax rate
create unique index uq_active_default_tax_rate
  on tax_rates (is_default) where is_default = true and is_active = true and deleted_at is null;

-- one active default POS warehouse
create unique index uq_default_pos_warehouse
  on warehouses (is_default) where is_default = true and is_active = true and is_pos_location = true;

-- po item cannot be over-received
alter table purchase_order_items
  add constraint chk_received_lte_ordered check (qty_received <= qty_ordered);
```

---

## 5. Technology Stack

| Layer | Technology | Free tier |
|-------|-----------|-----------|
| Framework | Next.js 15 (App Router) | — |
| Language | TypeScript (strict) | — |
| UI | Tailwind 4 + shadcn/ui + Radix UI | — |
| Forms | react-hook-form + zod | — |
| Server state | TanStack Query v5 | — |
| Auth | Supabase Auth (`@supabase/ssr`) | Supabase Free |
| Database | Supabase Postgres | Supabase Free (~500 MB) |
| Realtime | Supabase Realtime (optional, Phase 7) | Supabase Free (2 concurrent) |
| Storage | Supabase Storage | Supabase Free (1 GB) |
| Hosting | Cloudflare Pages + Workers (OpenNext) | Cloudflare Free (unlimited BW, 100k req/day) |
| PWA | `next-pwa` (Workbox) | — |
| Offline DB | `idb` (IndexedDB wrapper) | — |
| Testing | Vitest (unit), Playwright (E2E) | — |
| CI/CD | GitHub Actions | GitHub Free |
| Design | Industrial Atelier (Racing Orange #FF5722, Inter, 2–8px radius) | — |

---

## 6. Repository Structure (TRDNT)

```
K:/TRDNT/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Login, forgot-password, reset, callback
│   ├── (app)/                    # Protected shell
│   │   ├── layout.tsx            # MainLayout — sidebar, header, auth check
│   │   ├── dashboard/
│   │   ├── pos/
│   │   ├── catalog/
│   │   ├── inventory/
│   │   ├── customers/
│   │   ├── transactions/
│   │   ├── returns/
│   │   ├── reports/
│   │   ├── purchasing/
│   │   ├── settings/
│   │   ├── users/
│   │   └── system/               # audit, health, rollout (superadmin)
│   └── api/                      # Route Handlers (atomic ops)
│       ├── checkout/route.ts
│       ├── returns/route.ts
│       ├── inventory/adjust/route.ts
│       └── purchasing/receive/route.ts
├── components/
│   ├── ui/                       # shadcn/ui primitives
│   ├── layout/                   # MainLayout, Sidebar, Header
│   └── modules/                  # Domain modules (same structure as Rayn)
├── hooks/
│   └── modules/                  # usePos, useCatalog, useInventory, etc.
├── lib/
│   ├── supabase/
│   │   ├── client.ts             # Browser client
│   │   ├── server.ts             # Server client (SSR)
│   │   └── middleware.ts         # Session refresh
│   ├── offline/
│   │   ├── db.ts                 # IndexedDB schema (idb)
│   │   ├── sync.ts               # Sync pending sales on reconnect
│   │   └── catalog.ts            # Catalog sync on login
│   └── permissions.ts            # Permission check utilities
├── services/
│   └── modules/                  # Typed Supabase query functions
├── supabase/
│   ├── migrations/               # All schema migrations (numbered)
│   ├── functions/                # Edge Functions (PDF, receipt QR, etc.)
│   └── seed.sql                  # Reference data + RBAC seed
├── public/
│   ├── manifest.json             # PWA manifest
│   ├── sw.js                     # Custom SW (or generated by next-pwa)
│   └── icons/                    # PWA icons
├── middleware.ts                 # Auth session + RBAC route protection
├── wrangler.toml                 # Cloudflare Workers config
├── next.config.ts                # next-pwa config + OpenNext
├── docs/
│   └── TRDNT-rebuild-strategy.md
└── README.md
```

---

## 7. Delivery Phases (MVP → Full Parity)

### Phase 0 — Foundation (Week 1)
**Goal:** Working deploy pipeline with auth.

- Init Next.js 15 (App Router, TypeScript, Tailwind 4, ESLint)
- Add `@cloudflare/next-on-pages` (OpenNext) + `wrangler.toml`
- Add `next-pwa` with Workbox; create `manifest.json` + placeholder icons
- Supabase CLI init; connect fresh free project
- Migrations: `profiles`, `roles`, `permissions`, `role_permissions`, `warehouses` (MAIN seed), `tax_rates` (NO_TAX + VAT_12 seed), `payment_methods` (CASH/GCASH/MAYA/CARD/BANK_TRANSFER seed)
- Supabase Auth custom claim hook for `user_role`
- Next.js middleware: session validation + role-based redirect
- Login page → protected app shell (sidebar, header, role-aware nav)
- GitHub Actions: lint + typecheck + deploy to Cloudflare Pages
- Verify installable (manifest + HTTPS + SW)

### Phase 1 — Auth + RBAC (Week 1–2)
**Goal:** Users can log in with role enforcement; admin can manage users and roles.

- All 30 permission strings seeded
- Admin/superadmin static permissions; staff DB-mutable via `role_permissions`
- User management: invite (Supabase invite), deactivate (soft), reset password, set manager PIN
- `usePermissions()` hook; `PermissionGuard` component
- Manager PIN: hash stored in `profiles.manager_pin_hash`; verify via Route Handler (rate-limited)
- Settings: profile, security (change password), manager PIN

### Phase 2 — Catalog + Vehicles + Inventory (Week 2–3)
**Goal:** Admin can manage the product catalog and see stock.

- Brands, categories, UOM, tax rates (CRUD + RLS)
- Products + variants + barcodes; auto-create stock row on variant insert (Postgres trigger)
- Vehicle makes, models, fitments (seed-only initially; CRUD in Phase 6)
- Inventory stock view; `adjust_stock()` RPC
- Stock movement ledger
- IndexedDB catalog sync on login (products + categories → offline store)

### Phase 3 — POS Core — MVP Complete (Week 3–4)
**Goal:** A cashier can open a session, sell stocked parts, close, and print a receipt.

- POS product/barcode search (browser + offline IndexedDB path)
- Cart with line discount + manager override modal (Route Handler PIN verify)
- Cash session open/close
- `complete_checkout()` Postgres function (atomic, idempotent on `offline_id`)
- Receipt view + print
- Offline checkout queue → IndexedDB `pendingSales` → sync on reconnect (Background Sync + online listener)
- Vehicle fitment lookup in POS

**MVP definition of done:** Cashier logs in on an installed PWA (offline-capable), opens a session, searches parts, adds to cart, applies discount (with manager PIN if needed), checks out, inventory updates correctly, receipt prints, session closes with correct variance.

### Phase 4 — Customers (Week 4)
- Customer CRUD + auto-code generation
- Attach customer to sale (POS customer picker)
- Customer transaction history

### Phase 5 — Purchasing (Week 5)
- Supplier CRUD
- Purchase order create/submit/cancel
- `receive_purchase_order()` RPC (stock + weighted avg cost + movement)
- PO status progression

### Phase 6 — Returns + Transactions + Reports (Week 6–7)
- `process_return()` RPC + UI (restock optional, cash refund requires open session)
- Transaction list + detail view + filters
- Reports: date range, CSV export first; PDF via Edge Function (receipt-style)
- Dashboard KPIs (sales today, stock alerts, top sellers)

### Phase 7 — Admin Parity + System Tools (Week 7–8)
- Users/RBAC admin module (full parity with Rayn)
- Role permissions matrix (edit staff permissions)
- Audit log viewer
- Business profile settings
- Tax rate management
- System health check page (simplified — no rollout flags needed on greenfield)
- Reconciliation: stock check, payment totals check

### Phase 8 — Hardening + Production (Week 8–9)
- Playwright smoke suite: login → sell → stock check → return → reconcile
- RLS policy negative tests (staff cannot see cost, cannot access purchasing)
- Concurrency test for checkout (fill gap from Rayn)
- Seed script for demo catalog (motorcycle parts reference data)
- `max_discount_pct` enforced server-side in `complete_checkout()` (close Rayn gap)
- Manager override cryptographically bound: checkout payload includes `override_token` signed by Route Handler after PIN verify
- Production Cloudflare project + custom domain
- Supabase backups enabled

---

## 8. Business Logic Gaps Closed in TRDNT

Rayn had three known gaps in business logic enforcement. TRDNT closes all three:

| Gap | Rayn behavior | TRDNT fix |
|-----|--------------|-----------|
| `max_discount_pct` not server-enforced | Frontend-only guard | `complete_checkout()` validates discount % ≤ `profiles.max_discount_pct` for staff; raises error if exceeded without override token |
| Manager override not bound to checkout | Audit log only; frontend proceeds without server proof | Route Handler issues signed `override_token` (HMAC, 5 min TTL); `complete_checkout()` requires + verifies token for discounts above staff ceiling |
| Void API unimplemented | Models exist, no endpoint | `void_transaction()` RPC; accessible to admin/superadmin only |

---

## 9. Free Tier Sustainability

| Resource | Free limit | Expected TRDNT usage | Safe? |
|----------|-----------|----------------------|-------|
| Supabase Postgres | ~500 MB | Single-store catalog + ledgers ≈ 50–80 MB/year | Yes |
| Supabase Auth | Unlimited MAU on Free | < 20 staff users | Yes |
| Supabase Edge Functions | 500k invocations/month free | PDF/QR ops on demand | Yes |
| Supabase Storage | 1 GB | Receipt PDFs + product images | Yes (compress images) |
| Cloudflare Workers | 100k req/day | ~500 sales/day × 3 req/sale = 1,500/day | Yes (67× headroom) |
| Cloudflare Bandwidth | Unlimited | N/A | Yes |
| GitHub Actions | 2,000 min/month | ~5 min/deploy × 20 deploys = 100 min | Yes |

**Efficiency rules to stay within free tiers:**
1. Prefer Supabase `supabase-js` client + RLS for reads — no Worker involved
2. Reserve Route Handlers (Workers) for atomic writes only
3. PDF generation in Supabase Edge Functions (not Workers) — larger compute budget
4. Product images: store original in Supabase Storage, serve via Cloudflare CDN (Workers R2 binding if needed later)
5. Monitor DB size monthly — compress/archive old stock movements annually if needed

---

## 10. Key Risks and Mitigations

| Risk | Likelihood | Mitigation |
|------|-----------|------------|
| OpenNext Cloudflare compatibility with Next.js 15 features | Medium | Pin Next.js version; test early in Phase 0; fallback to static export + Edge Functions if needed |
| Supabase free tier DB size (500 MB) exceeded | Low (single store) | Archive old stock movements to cold storage; monitor quarterly |
| Cloudflare 100k req/day limit during heavy use | Low (< 500 sales/day) | Push reads to Supabase direct; only writes through Workers |
| RLS policy complexity causing performance issues | Medium | Add indexes on all FK + role-filtered columns; use `EXPLAIN ANALYZE` on checkout path |
| Offline sync conflicts (mobile PWA + concurrent cashiers) | Medium | `offline_id` UUID dedup (preserved from Rayn); last-write-wins for catalog; queue-and-sync for sales |
| Supabase JWT custom claims drift (role changes not reflected) | Low | Force re-login on role change; or use short-lived sessions (1 hr) |
| Cloudflare Workers CPU time limit (10ms free, 50ms paid) | Low | Checkout RPC is Postgres-side; Workers just pass the call; CPU time in Worker is minimal |

---

## 11. Rayn Reference Map

When implementing each TRDNT module, use the corresponding Rayn source as the behavioral oracle:

| TRDNT module | Rayn backend oracle | Rayn frontend oracle |
|-------------|--------------------|--------------------|
| Auth/RBAC | `authentication/models.py`, `rbac.py`, `core/rbac_policy.py` | `AuthContext.tsx`, `guards/`, `usePermissions.ts` |
| Catalog | `catalog/models.py`, `catalog/views.py` | `components/modules/catalog/` |
| Inventory | `inventory/models.py`, `inventory/views.py` | `components/modules/inventory/` |
| POS | `pos/services.py`, `pos/signals.py` | `components/modules/pos/`, `hooks/usePosCheckout.ts` |
| Customers | `customers/models.py`, `customers/views.py` | `components/modules/customers/` |
| Purchasing | `purchasing/services.py`, `purchasing/models.py` | `components/modules/purchasing/` |
| Returns | `pos/services.py::process_sale_return` | `components/modules/returns/` |
| Reports | `pos/views/` (dashboard endpoint) | `components/modules/reports/` |
| Offline | `pos/signals.py` (deduct logic) | `lib/offlineDb.ts`, `lib/offlineSync.ts` |
| Design | `docs/DESIGN.md` | `apps/web/src/index.css`, `lib/theme-registry.ts` |
| Tests | `pos/tests.py`, `purchasing/tests.py` | `src/**/*.test.tsx` (Vitest) |

**Permission string vocabulary** (must match exactly for RBAC parity):
`products:read`, `products:write`, `products:delete`, `products:pricing`, `products:cost`, `tax_rates:read`, `tax_rates:write`, `inventory:read`, `inventory:adjust`, `pos:sell`, `pos:void`, `returns:create`, `returns:approve`, `receipts:read`, `receipts:issue`, `customers:read`, `customers:write`, `reports:read`, `reports:export`, `settings:read`, `settings:write`, `users:read`, `users:create`, `users:update`, `users:deactivate`, `users:reset_password`, `roles:read`, `roles:update_permissions`, `system:manage_admins`, `system:audit`

---

## 12. Next Actions

1. **Confirm Supabase project** — create fresh free project, note `SUPABASE_URL` + `ANON_KEY` + `SERVICE_ROLE_KEY`
2. **Execute Phase 0** — scaffold Next.js + OpenNext + next-pwa + connect Supabase CLI
3. **Write initial migration** — `supabase/migrations/0001_auth_rbac.sql` (profiles, roles, permissions, role_permissions, auth hook)
4. **Verify Cloudflare deploy** — `wrangler deploy` on empty shell; confirm free Pages project created
5. **Port Industrial Atelier tokens** — copy `index.css` CSS variables from Rayn; adapt for Next.js (remove Vite-specific patterns)
6. Begin Phase 1 sprint

The plan document is the authoritative reference. Update it as decisions are made during implementation.
