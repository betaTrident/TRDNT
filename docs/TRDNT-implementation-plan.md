# TRDNT — Complete Implementation Plan

**Reference:** [TRDNT-rebuild-strategy.md](./TRDNT-rebuild-strategy.md)  
**Document date:** 2026-08-06  
**Status:** In progress — Phases 0–2 on feature branches; Phase 3 (MVP) is next  
**Last status update:** 2026-08-06  
**Active branch:** `feat/phase-2-catalog-inventory`

---

## Implementation Status (as of 2026-08-06)

Snapshot of the repo against this plan. Gate-check boxes in each phase section below are kept in sync with this summary.

### Phase overview

| Phase | Goal | Progress | Branch / notes |
|-------|------|----------|----------------|
| **0** | Foundation — deployable shell, auth routes, PWA, CI | **~85%** | `feat/phase-0-foundation` — merged to feature line; Cloudflare deploy still stubbed |
| **1** | Auth + RBAC — roles, PIN, user admin | **~90%** | `feat/phase-1-auth-rbac` — requires manual Custom Access Token Hook in Supabase |
| **2** | Catalog + inventory | **~75%** | `feat/phase-2-catalog-inventory` — schema + pages; vehicle UI not built |
| **3** | POS MVP (online + offline) | **0%** | Not started — **next major milestone** |
| **4** | Customers | **0%** | — |
| **5** | Purchasing | **~5%** | Placeholder `/purchasing` page only |
| **6** | Returns, transactions, reports, dashboard | **~10%** | Dashboard is Phase 1 debug view; no operational modules |
| **7** | Admin parity + system | **~40%** | Users admin + settings done early (originally Phase 7) |
| **8** | Hardening + production | **~5%** | Vitest only; no Playwright E2E or Lighthouse CI |

**Estimated remaining:** ~4–6 weeks to full parity (Phases 3–8).

### What is done and implemented

**Phase 0**
- [x] Next.js 15 + React 19 + Tailwind 4 + Industrial Atelier `globals.css`
- [x] Supabase browser/server clients + middleware session refresh
- [x] Auth routes: `/login`, `/forgot-password`, `/reset-password`, `/auth/callback`
- [x] Protected app shell with role-aware navigation
- [x] PWA (`@ducanh2912/next-pwa`), `manifest.json`, icons, `/offline` fallback
- [x] CI: `type-check`, `lint`, `vitest` on push/PR
- [x] `.env.example` with required variables

**Phase 1**
- [x] `useAuth`, `usePermissions`, `AuthGuard`, `RoleGuard`, `PermissionGuard`
- [x] Migrations: `0001_auth_rbac.sql`, `phase1_auth_rls_audit.sql` (RLS, audit logs, PIN rate limits)
- [x] Manager PIN set (`/api/auth/manager-pin`) + verify (`/api/pos/verify-pin`) with HMAC override token
- [x] Users admin: invite, role change, deactivate/reactivate, password reset (`/users`)
- [x] Settings page with manager PIN section
- [x] Middleware blocks staff from `/purchasing` and `/users`

**Phase 2**
- [x] Migration `phase2_catalog_inventory.sql` — catalog, vehicles schema, inventory, RLS
- [x] `create_stock_on_variant_insert` trigger + `adjust_stock` RPC
- [x] `/catalog` — products, categories, create/edit dialog, server actions
- [x] `/inventory` — stock table, movements tab, adjust dialog, `/api/inventory/adjust`
- [x] `catalog.service.ts`, `inventory.service.ts`, `query-keys.ts`
- [x] Offline IndexedDB catalog sync on login (`syncCatalogForOffline`)
- [x] Cost visibility gated via RLS (`jwt_can_see_cost()`)

### What is not done (by phase)

**Phase 0 gaps**
- [ ] Cloudflare Pages deploy wired in CI (OpenNext + wrangler — currently stub)
- [ ] Full shadcn/ui primitive set from Rayn (only core subset installed)
- [ ] Full Rayn layout port (`MainLayout`, `AppSidebar`, `AppHeader` — simplified `AppShell` in place)

**Phase 1 gaps**
- [ ] Custom Access Token Hook enabled in Supabase Dashboard (manual step — see README)
- [ ] Automated E2E verification of all three roles logging in

**Phase 2 gaps**
- [ ] Vehicle/fitment admin UI (schema + RLS only)
- [ ] Brands admin UI
- [ ] Full Rayn catalog module port (`UnifiedProductDialog`, fitment tabs, etc.)
- [ ] Trigram search verified end-to-end in product toolbar UX

**Phases 3–8**
- [ ] `/pos` route and all POS module components
- [ ] `complete_checkout()` RPC + `/api/pos/checkout`
- [ ] Offline sales queue + background sync
- [ ] Customers, returns, transactions, reports modules
- [ ] Purchasing workflows (beyond placeholder page)
- [ ] System audit, health, receipts
- [ ] Playwright E2E suite (`test:e2e` script)
- [ ] Lighthouse CI + production Cloudflare/Supabase checklist

### Deviations from this plan

| Area | Plan | Actual |
|------|------|--------|
| Users admin | Phase 7 | Delivered in Phase 1 |
| PWA package | `next-pwa` | `@ducanh2912/next-pwa` |
| Cloudflare adapter | `@cloudflare/next-on-pages` | `@opennextjs/cloudflare` (not wired in CI yet) |
| Component strategy | Bulk `[COPY]` from Rayn | Lean TRDNT-specific modules |
| Migrations | 12 numbered files | 3 consolidated migrations |
| Deploy script | `wrangler pages deploy` | Placeholder until OpenNext build lands |

### Manual prerequisites (before RBAC testing)

1. Enable **Custom Access Token** hook in [Supabase Dashboard → Auth → Hooks](https://supabase.com/dashboard) → `public.custom_access_token_hook`
2. Create first superadmin via SQL (see `README.md`)
3. Sign out and sign in again so JWT includes `user_role` + `permissions`

---

## How to Read This Document

Each phase is self-contained. Complete all items in a phase before starting the next. Every phase ends with a **gate check** — a set of conditions that must be true before proceeding.

**Notation:**
- `[COPY]` — File can be copied from Rayn with minimal adaptation
- `[ADAPT]` — File copied from Rayn but requires changes (router, auth, data layer)
- `[NEW]` — Written from scratch for TRDNT

---

## Part 1 — Component Strategy

### 1.1 shadcn/ui as the Component Foundation

TRDNT uses the same shadcn/ui + Radix UI stack as Rayn. All 63 UI primitives from Rayn's `components/ui/` can be migrated directly — the Tailwind 4 token system and CSS variables are identical.

**Install flow (Phase 0):**
```bash
npx shadcn@latest init
# Choose: TypeScript, App Router, Tailwind CSS, src/ directory: No, import alias: @/
# Then add individual components as needed per phase
```

**shadcn components to add by phase:**

| Phase | Components |
|-------|-----------|
| 0 | `button`, `input`, `label`, `separator`, `skeleton`, `badge`, `avatar`, `tooltip` |
| 1 | `form`, `dialog`, `alert-dialog`, `dropdown-menu`, `sheet`, `tabs`, `switch`, `checkbox`, `select`, `input-otp`, `sonner` |
| 2 | `table`, `card`, `combobox`, `popover`, `calendar`, `pagination`, `scroll-area`, `accordion`, `collapsible`, `progress` |
| 3 | `drawer`, `slider`, `toggle`, `toggle-group`, `command` |
| 4–8 | `chart`, `carousel`, `resizable`, `navigation-menu`, `sidebar` |

### 1.2 Custom UI Components — Copy from Rayn

These files from `K:\Rayn-Motoparts-POS\apps\web\src\components\ui\` are copied verbatim (they depend only on shadcn primitives and Tailwind tokens, which are identical in TRDNT):

| File | Notes |
|------|-------|
| `data-table.tsx` | `[COPY]` — generic sortable/filterable table |
| `page-state.tsx` | `[COPY]` — `PageLoadingState`, `PageEmptyState`, `PageErrorState` |
| `PageStatCard.tsx` | `[COPY]` — KPI card with icon/value/label |
| `server-pagination-footer.tsx` | `[COPY]` — pagination controls |
| `spinner.tsx` | `[COPY]` |
| `empty.tsx` | `[COPY]` |
| `button-group.tsx` | `[COPY]` |
| `input-group.tsx` | `[COPY]` |
| `native-select.tsx` | `[COPY]` |
| `kbd.tsx` | `[COPY]` |
| `field.tsx` | `[COPY]` |
| `item.tsx` | `[COPY]` |
| `ThemeToggle.tsx` | `[COPY]` |
| `combobox.tsx` | `[COPY]` |
| `sonner.tsx` | `[COPY]` — themed Sonner wrapper |

### 1.3 Layout Components — Adapt from Rayn

| Rayn file | TRDNT file | Change |
|-----------|-----------|--------|
| `MainLayout.tsx` | `components/layout/MainLayout.tsx` | `[ADAPT]` — replace React Router `<Outlet />` with Next.js `children`; replace `useNavigate` with `useRouter`; wrap in `'use client'` where needed |
| `AppSidebar.tsx` | `components/layout/AppSidebar.tsx` | `[ADAPT]` — replace React Router `NavLink` with Next.js `Link`; replace `useLocation` with `usePathname` |
| `AppHeader.tsx` | `components/layout/AppHeader.tsx` | `[ADAPT]` — replace React Router navigation; keep theme toggle, user menu |
| `PageHeader.tsx` | `components/layout/PageHeader.tsx` | `[COPY]` — pure display, no router deps |
| `DateTimeDisplay.tsx` | `components/layout/DateTimeDisplay.tsx` | `[COPY]` |

### 1.4 Module Components — Adapt from Rayn

Module components are ported domain by domain. The adaptation pattern is always the same:

**What changes:**
- `import { useNavigate, Link } from 'react-router'` → `import { useRouter } from 'next/navigation'` / `import Link from 'next/link'`
- `axiosService.get(...)` → `supabase.from(...).select(...)` or `supabase.rpc(...)`
- `AuthContext` fields → `useAuth()` from `lib/auth/client.ts` (same interface, different implementation)
- `React.lazy()` + `<Suspense>` → Next.js handles code splitting automatically

**What stays the same:**
- All JSX markup and Tailwind classes (design is preserved exactly)
- Component structure, props, state logic
- RHF + Zod schemas (shared between client and server in TRDNT)
- Toast patterns (`sonner`)
- Modal/dialog/sheet patterns
- All Industrial Atelier utility classes (`.ia-chip-green`, `.ia-well`, etc.)

### 1.5 Key React Adaptation Patterns

```typescript
// Rayn: React Router navigation
import { useNavigate } from 'react-router'
const navigate = useNavigate()
navigate('/app/admin/catalog')

// TRDNT: Next.js navigation
import { useRouter } from 'next/navigation'
const router = useRouter()
router.push('/catalog')

// ---

// Rayn: React Router Link
import { Link } from 'react-router'
<Link to="/app/admin/pos">POS</Link>

// TRDNT: Next.js Link
import Link from 'next/link'
<Link href="/pos">POS</Link>

// ---

// Rayn: useLocation for active nav
import { useLocation } from 'react-router'
const { pathname } = useLocation()

// TRDNT: Next.js pathname
'use client'
import { usePathname } from 'next/navigation'
const pathname = usePathname()

// ---

// Rayn: Axios service call
import { catalogService } from '@/services/modules/catalog.service'
const { data } = useQuery({ queryKey: queryKeys.catalog.products(), queryFn: catalogService.getProducts })

// TRDNT: Supabase client query (same hook pattern)
import { getProducts } from '@/services/modules/catalog.service'
const { data } = useQuery({ queryKey: queryKeys.catalog.products(), queryFn: getProducts })

// catalog.service.ts uses supabase.from('products').select(...)
```

### 1.6 Route Simplification

Rayn splits `/app/admin/*` and `/app/staff/*` as separate routes for the same pages. In TRDNT, App Router's layout system handles this more cleanly — one route set, role-aware layout:

```
Rayn: /app/admin/catalog and /app/staff/catalog → same CatalogModulePage
TRDNT: /catalog → CatalogPage, layout checks role for what actions to show
```

This eliminates duplicate route declarations. The `middleware.ts` handles role-based redirect from `/` to the default route. Within pages, `usePermissions()` controls what actions are visible.

---

## Part 2 — Design System Port

### 2.1 globals.css

Copy Rayn's `apps/web/src/index.css` entirely to `app/globals.css`. Remove only:
- `@import "shadcn/tailwind.css"` → handled by `next.config.ts`
- Vite-specific comments

Replace with:
```css
@import "tailwindcss";
@import "tw-animate-css";

/* paste all Rayn index.css content below */
```

This gives TRDNT all 7 themes (light, dark, obsidian, stealth, cobalt, dusk, amber), all CSS variable tokens, all `@layer utilities` classes (`.ia-gradient`, `.ia-well`, `.ia-chip-*`, etc.) — the full Industrial Atelier design system.

### 2.2 Tailwind Config

```typescript
// tailwind.config.ts
import type { Config } from 'tailwindcss'

export default {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      borderRadius: {
        xs: '2px',
        sm: '4px',   // default for buttons, inputs
        md: '6px',   // cards, panels
        lg: '8px',   // dialogs, drawers (max)
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
} satisfies Config
```

### 2.3 Fonts (next/font)

```typescript
// app/layout.tsx
import { Inter } from 'next/font/google'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#FF5722" />
      </head>
      <body className={inter.variable}>
        {children}
      </body>
    </html>
  )
}
```

---

## Part 3 — Phase 0: Foundation

**Goal:** Deployable app shell with auth, correct deploy pipeline, and PWA installability confirmed.  
**Duration:** 3–5 days

### 3.1 Next.js Project Init

```bash
cd K:\TRDNT
npx create-next-app@latest . \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --no-src-dir \
  --import-alias "@/*"
```

### 3.2 Core Dependencies

```bash
# Supabase
npm install @supabase/supabase-js @supabase/ssr

# UI
npm install class-variance-authority clsx tailwind-merge
npm install @radix-ui/react-slot
npm install lucide-react

# Tailwind
npm install tw-animate-css

# Forms + Validation
npm install react-hook-form @hookform/resolvers zod

# Server state
npm install @tanstack/react-query @tanstack/react-query-devtools

# Offline + PWA
npm install idb
npm install next-pwa

# Notifications
npm install sonner

# Theme
npm install next-themes

# Cloudflare
npm install -D @cloudflare/next-on-pages wrangler
```

### 3.3 Cloudflare Setup

```toml
# wrangler.toml
name = "trdnt-pos"
compatibility_date = "2025-01-01"
compatibility_flags = ["nodejs_compat"]
pages_build_output_dir = ".vercel/output/static"
```

```typescript
// next.config.ts
import type { NextConfig } from 'next'
const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
})

const nextConfig: NextConfig = {
  // Required for Cloudflare Workers runtime
  experimental: {
    serverComponentsExternalPackages: ['@supabase/ssr'],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
}

export default withPWA(nextConfig)
```

### 3.4 Environment Variables

```bash
# .env.local (not committed)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # server-only, never NEXT_PUBLIC_
OVERRIDE_SECRET=<32-char random hex>
NEXT_PUBLIC_APP_ENV=development
```

```bash
# .env.example (committed — no real values)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OVERRIDE_SECRET=
NEXT_PUBLIC_APP_ENV=development
```

### 3.5 Supabase Client Setup

```typescript
// lib/supabase/client.ts — browser client (anon key, RLS enforced)
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database.types'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

```typescript
// lib/supabase/server.ts — server client (service_role for atomic ops)
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/types/database.types'

export async function createServerSupabaseClient() {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: (c) => c.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } }
  )
}

// Service role client — use ONLY in Route Handlers for atomic ops
export function createServiceRoleClient() {
  const { createClient } = require('@supabase/supabase-js')
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
```

```typescript
// middleware.ts — session refresh + RBAC route protection
import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PUBLIC_ROUTES = ['/login', '/forgot-password', '/reset-password', '/auth/callback']
const SUPERADMIN_ROUTES = ['/system']
const ADMIN_ROUTES = ['/purchasing', '/users']

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => request.cookies.getAll(), setAll: (c) => c.forEach(({ name, value, options }) => response.cookies.set(name, value, options)) } }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  if (PUBLIC_ROUTES.some(r => pathname.startsWith(r))) {
    if (user) return NextResponse.redirect(new URL('/', request.url))
    return response
  }

  if (!user) return NextResponse.redirect(new URL('/login', request.url))

  const role = user.app_metadata?.user_role ?? 'staff'

  if (SUPERADMIN_ROUTES.some(r => pathname.startsWith(r)) && role !== 'superadmin') {
    return NextResponse.redirect(new URL('/unauthorized', request.url))
  }

  if (ADMIN_ROUTES.some(r => pathname.startsWith(r)) && !['superadmin', 'admin'].includes(role)) {
    return NextResponse.redirect(new URL('/unauthorized', request.url))
  }

  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icons|manifest.json|sw.js).*)'] }
```

### 3.6 App Directory Structure (Phase 0 skeleton)

```
app/
├── layout.tsx                  # Root layout (Inter font, ThemeProvider, QueryProvider)
├── globals.css                 # Industrial Atelier tokens (ported from Rayn)
├── (auth)/
│   ├── layout.tsx              # Auth shell (centered card)
│   ├── login/page.tsx
│   ├── forgot-password/page.tsx
│   └── reset-password/page.tsx
├── auth/
│   └── callback/route.ts       # Supabase OAuth callback handler
├── (app)/
│   ├── layout.tsx              # Protected shell (sidebar + header, checks session)
│   └── dashboard/
│       └── page.tsx            # placeholder RSC
├── unauthorized/page.tsx
└── not-found.tsx
```

### 3.7 Providers Setup

```typescript
// app/layout.tsx
import { ThemeProvider } from 'next-themes'
import QueryProvider from '@/components/providers/QueryProvider'

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.variable}>
        <ThemeProvider attribute="class" defaultTheme="light" storageKey="ia-theme">
          <QueryProvider>
            {children}
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
```

```typescript
// components/providers/QueryProvider.tsx
'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState } from 'react'

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 5 * 60 * 1000, retry: false, refetchOnWindowFocus: false },
    },
  }))
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
```

### 3.8 PWA Manifest + Icons

```json
// public/manifest.json
{
  "name": "TRDNT Motoparts POS",
  "short_name": "TRDNT",
  "description": "Inventory and Point-of-Sale for Rayn Motoparts",
  "start_url": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#121416",
  "theme_color": "#FF5722",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "categories": ["business", "productivity"],
  "shortcuts": [
    { "name": "POS", "url": "/pos", "icons": [{ "src": "/icons/shortcut-pos.png", "sizes": "96x96" }] }
  ]
}
```

Create 192×512px Industrial Atelier branded icons (dark background, Racing Orange TRDNT wordmark or motorsport emblem).

### 3.9 Supabase Initial Migration

```sql
-- supabase/migrations/0001_auth_rbac.sql

-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";

-- Profiles: extends auth.users
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  role              text not null default 'staff' check (role in ('superadmin', 'admin', 'staff')),
  role_id           uuid references public.roles(id) on delete set null,
  first_name        text not null default '',
  last_name         text not null default '',
  email             text not null,
  phone             text,
  position          text,
  manager_pin_hash  text,
  max_discount_pct  numeric(5,2) not null default 0 check (max_discount_pct >= 0 and max_discount_pct <= 100),
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Roles
create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (name in ('superadmin', 'admin', 'staff')),
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Permissions
create table public.permissions (
  id          uuid primary key default gen_random_uuid(),
  module      text not null,
  action      text not null,
  description text,
  created_at  timestamptz not null default now(),
  constraint uq_permission unique (module, action)
);

-- Role → Permission mapping (for staff only; admin/superadmin are static)
create table public.role_permissions (
  id            uuid primary key default gen_random_uuid(),
  role_id       uuid not null references public.roles(id) on delete cascade,
  permission_key text not null,  -- 'module:action' shorthand
  constraint uq_role_permission unique (role_id, permission_key)
);

-- Custom JWT claim hook: embeds user_role + permissions in token
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _role  text;
  _perms text[];
begin
  select p.role,
    case p.role
      when 'superadmin' then array(select module || ':' || action from permissions)
      when 'admin' then array[
        'products:read','products:write','products:delete','products:pricing','products:cost',
        'tax_rates:read','tax_rates:write','inventory:read','inventory:adjust',
        'pos:sell','pos:void','returns:create','returns:approve','receipts:read','receipts:issue',
        'customers:read','customers:write','reports:read','reports:export',
        'settings:read','settings:write','users:read','users:create','users:update',
        'users:deactivate','users:reset_password','roles:read','roles:update_permissions'
      ]
      else array(
        select rp.permission_key from role_permissions rp where rp.role_id = p.role_id
      )
    end
  into _role, _perms
  from profiles p
  where p.id = (event->>'user_id')::uuid;

  return jsonb_set(
    jsonb_set(event, '{claims,user_role}', to_jsonb(coalesce(_role, 'staff'))),
    '{claims,permissions}', to_jsonb(coalesce(_perms, array[]::text[]))
  );
end;
$$;

grant execute on function public.custom_access_token_hook to supabase_auth_admin;
```

```sql
-- supabase/seed.sql

-- Roles
insert into roles (name, description) values
  ('superadmin', 'Full system access'),
  ('admin', 'Store management access'),
  ('staff', 'Cashier and sales access');

-- Permissions (all 30 strings)
insert into permissions (module, action) values
  ('products','read'), ('products','write'), ('products','delete'),
  ('products','pricing'), ('products','cost'),
  ('tax_rates','read'), ('tax_rates','write'),
  ('inventory','read'), ('inventory','adjust'),
  ('pos','sell'), ('pos','void'),
  ('returns','create'), ('returns','approve'),
  ('receipts','read'), ('receipts','issue'),
  ('customers','read'), ('customers','write'),
  ('reports','read'), ('reports','export'),
  ('settings','read'), ('settings','write'),
  ('users','read'), ('users','create'), ('users','update'),
  ('users','deactivate'), ('users','reset_password'),
  ('roles','read'), ('roles','update_permissions'),
  ('system','manage_admins'), ('system','audit');

-- Staff default permissions
insert into role_permissions (role_id, permission_key)
select r.id, p.module || ':' || p.action
from roles r, permissions p
where r.name = 'staff'
  and (p.module || ':' || p.action) in (
    'products:read','products:write','inventory:read',
    'pos:sell','returns:create','receipts:read','receipts:issue',
    'customers:read','customers:write','reports:read','settings:read','settings:write'
  );
```

### 3.10 GitHub Actions CI

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm run type-check
      - run: npm run lint
      - run: npm run test

  deploy:
    needs: quality
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm run build
      - uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy .vercel/output/static --project-name=trdnt-pos
```

```json
// package.json scripts
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "type-check": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "deploy": "wrangler pages deploy .vercel/output/static"
  }
}
```

### Phase 0 Gate Check

- [x] `npm run build` succeeds with zero TypeScript errors
- [x] `npm run lint` is clean
- [ ] App deploys to Cloudflare Pages (`wrangler pages deploy` works) — CI stub only; OpenNext not wired
- [x] Login page renders at `/login`
- [x] Auth callback at `/auth/callback` works (redirects to `/dashboard`)
- [x] Middleware redirects unauthenticated users to `/login`
- [x] App is installable as PWA (Chrome DevTools → Application → Manifest shows no errors)
- [x] Service Worker registers successfully (production build; disabled in development)

---

## Part 4 — Phase 1: Auth + RBAC

**Goal:** All 3 roles can log in; admin can invite, deactivate, reset users; manager PIN fully functional.  
**Duration:** 3–4 days

### 4.1 Auth Hooks

```typescript
// lib/auth/useAuth.ts — client hook (matches Rayn AuthContext interface)
'use client'
import { createClient } from '@/lib/supabase/client'
import { useQuery } from '@tanstack/react-query'

export function useAuth() {
  const supabase = createClient()
  const { data: session, isLoading } = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      return user
    },
    staleTime: 60 * 1000,
  })

  const role = session?.app_metadata?.user_role ?? null
  const permissions: string[] = session?.app_metadata?.permissions ?? []

  return {
    user: session,
    role,
    roles: role ? [role] : [],
    permissions,
    isLoading,
    isAuthenticated: !!session,
    hasPermission: (key: string) => permissions.includes(key),
    hasAnyRole: (allowed: string[]) => allowed.includes(role ?? ''),
    signOut: () => supabase.auth.signOut(),
  }
}
```

```typescript
// lib/permissions.ts
export const PERMISSIONS = {
  products: { read: 'products:read', write: 'products:write', delete: 'products:delete', pricing: 'products:pricing', cost: 'products:cost' },
  inventory: { read: 'inventory:read', adjust: 'inventory:adjust' },
  pos: { sell: 'pos:sell', void: 'pos:void' },
  returns: { create: 'returns:create', approve: 'returns:approve' },
  receipts: { read: 'receipts:read', issue: 'receipts:issue' },
  customers: { read: 'customers:read', write: 'customers:write' },
  reports: { read: 'reports:read', export: 'reports:export' },
  settings: { read: 'settings:read', write: 'settings:write' },
  users: { read: 'users:read', create: 'users:create', update: 'users:update', deactivate: 'users:deactivate', resetPassword: 'users:reset_password' },
  roles: { read: 'roles:read', updatePermissions: 'roles:update_permissions' },
  system: { manageAdmins: 'system:manage_admins', audit: 'system:audit' },
  taxRates: { read: 'tax_rates:read', write: 'tax_rates:write' },
} as const
```

### 4.2 Guards (adapted from Rayn)

```typescript
// components/guards/AuthGuard.tsx
'use client'
import { useAuth } from '@/lib/auth/useAuth'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace('/login')
  }, [isLoading, isAuthenticated, router])

  if (isLoading) return <PageLoadingState label="Authenticating..." />
  if (!isAuthenticated) return null
  return <>{children}</>
}
```

```typescript
// components/guards/PermissionGuard.tsx — [ADAPT from Rayn]
'use client'
import { useAuth } from '@/lib/auth/useAuth'
import { redirect } from 'next/navigation'

export function PermissionGuard({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { hasPermission, isLoading } = useAuth()
  if (isLoading) return null
  if (!hasPermission(permission)) redirect('/unauthorized')
  return <>{children}</>
}
```

### 4.3 Login Page (adapted from Rayn)

`app/(auth)/login/page.tsx` — `[ADAPT]` from Rayn's `LoginPage.tsx`:
- Keep all JSX, Tailwind classes, RHF + Zod schema verbatim
- Replace `authService.login()` with `supabase.auth.signInWithPassword()`
- Replace React Router `useNavigate` with `useRouter`
- Keep the "remember me" UX (Supabase session persistence is controlled by `persistSession`)

### 4.4 Manager PIN Route Handler

```typescript
// app/api/pos/verify-pin/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase/server'
import { verifyPinSchema } from '@/lib/schemas/pos.schema'
import { signOverrideToken } from '@/lib/override-token'
import { checkRateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const limited = await checkRateLimit(`pin:${user.id}:${ip}`, 5, 15 * 60)
  if (limited) return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })

  const body = await request.json()
  const parsed = verifyPinSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid input' }, { status: 400 })

  const { pin, cart_hash } = parsed.data
  const adminClient = createServiceRoleClient()

  // Find any admin/superadmin with matching PIN
  const { data: profiles } = await adminClient
    .from('profiles')
    .select('id, manager_pin_hash, role')
    .in('role', ['admin', 'superadmin'])
    .not('manager_pin_hash', 'is', null)
    .is('deleted_at', null)

  const match = profiles?.find(p => verifyHash(pin, p.manager_pin_hash!))
  if (!match) return NextResponse.json({ error: 'Invalid PIN' }, { status: 401 })

  // Write audit log
  await adminClient.from('audit_logs').insert({
    table_name: 'manager_overrides', action: 'INSERT',
    changed_by_id: match.id, ip_address: ip,
    new_values: { context: 'discount', cashier_id: user.id, cart_hash }
  })

  const token = signOverrideToken({ cart_hash, manager_id: match.id })
  return NextResponse.json({ override_token: token, expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString() })
}
```

```typescript
// lib/override-token.ts
import { createHmac } from 'crypto'

const SECRET = process.env.OVERRIDE_SECRET!

export function signOverrideToken(payload: { cart_hash: string; manager_id: string }): string {
  const data = JSON.stringify({ ...payload, iat: Date.now() })
  const sig = createHmac('sha256', SECRET).update(data).digest('hex')
  return Buffer.from(JSON.stringify({ data, sig })).toString('base64url')
}

export function verifyOverrideToken(token: string, cart_hash: string): boolean {
  try {
    const { data, sig } = JSON.parse(Buffer.from(token, 'base64url').toString())
    const expected = createHmac('sha256', SECRET).update(data).digest('hex')
    if (expected !== sig) return false
    const payload = JSON.parse(data)
    if (payload.cart_hash !== cart_hash) return false
    if (Date.now() - payload.iat > 5 * 60 * 1000) return false
    return true
  } catch {
    return false
  }
}
```

### 4.5 RLS Policies — Auth Tables

```sql
-- supabase/migrations/0009_rls_policies.sql (auth section)

alter table profiles enable row level security;

-- Users can read their own profile
create policy "profiles_select_own" on profiles for select
  using (auth.uid() = id and deleted_at is null);

-- Admin/superadmin can read all profiles
create policy "profiles_select_admin" on profiles for select
  using (auth.jwt()->>'user_role' in ('admin', 'superadmin') and deleted_at is null);

-- Only superadmin can update other profiles
create policy "profiles_update_admin" on profiles for update
  using (auth.jwt()->>'user_role' = 'superadmin' or auth.uid() = id)
  with check (auth.jwt()->>'user_role' = 'superadmin' or auth.uid() = id);

alter table roles enable row level security;
create policy "roles_select" on roles for select using (auth.uid() is not null);
create policy "roles_update_superadmin" on roles for update using (auth.jwt()->>'user_role' = 'superadmin');

alter table permissions enable row level security;
create policy "permissions_select" on permissions for select using (auth.uid() is not null);

alter table role_permissions enable row level security;
create policy "role_permissions_select" on role_permissions for select using (auth.uid() is not null);
create policy "role_permissions_write_superadmin" on role_permissions for all
  using (auth.jwt()->>'user_role' = 'superadmin');
-- Admin can only modify staff role permissions
create policy "role_permissions_write_admin" on role_permissions for insert with check (
  auth.jwt()->>'user_role' = 'admin'
  and role_id = (select id from roles where name = 'staff')
);
```

### Phase 1 Gate Check

- [x] superadmin, admin, and staff can each log in and land on appropriate dashboard (requires Custom Access Token Hook)
- [x] Middleware redirects staff away from `/purchasing` and `/users`
- [x] `usePermissions().hasPermission('products:cost')` returns true for admin, false for staff
- [x] Manager PIN can be set by admin; verify returns 200 with `override_token`
- [x] 6th PIN attempt within 15 min returns 429
- [x] Logout clears session and redirects to `/login`

---

## Part 5 — Phase 2: Catalog + Vehicles + Inventory

**Goal:** Admin can fully manage catalog, stock, and see live inventory.  
**Duration:** 4–5 days

### 5.1 Migrations

```sql
-- supabase/migrations/0003_catalog.sql
create table public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  logo_url    text,
  country_origin char(2),
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories(id) on delete restrict,
  name        text not null unique,
  slug        text not null unique,
  description text,
  sort_order  smallint not null default 0,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.tax_rates (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  rate        numeric(8,4) not null default 0,
  treatment   text not null check (treatment in ('standard', 'zero_rated', 'exempt')),
  is_active   boolean not null default true,
  is_default  boolean not null default false,
  version     int not null default 1,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint chk_tax_rate_range check (rate >= 0 and rate <= 100),
  constraint chk_tax_treatment_rate check (
    (treatment = 'standard' and rate > 0) or
    (treatment in ('zero_rated', 'exempt') and rate = 0)
  )
);
create unique index uq_active_default_tax_rate on tax_rates (is_default)
  where is_default = true and is_active = true and deleted_at is null;

-- (products, product_variants, product_barcodes tables follow same pattern)
-- See full schema in strategy doc §5.2
```

### 5.2 Postgres Trigger: Variant → Stock Row

```sql
-- supabase/migrations/0011_triggers_audit.sql
create or replace function public.create_stock_on_variant_insert()
returns trigger language plpgsql security definer as $$
declare _warehouse_id uuid;
begin
  select id into _warehouse_id from warehouses
  where is_default = true and is_active = true and is_pos_location = true
  limit 1;

  if _warehouse_id is not null then
    insert into inventory_stock (product_variant_id, warehouse_id)
    values (new.id, _warehouse_id)
    on conflict (product_variant_id, warehouse_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger trg_create_stock_on_variant_insert
  after insert on product_variants
  for each row execute function create_stock_on_variant_insert();
```

### 5.3 Service Layer Pattern

```typescript
// services/modules/catalog.service.ts
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/types/database.types'

type Product = Database['public']['Tables']['products']['Row']

export async function getProducts(params: {
  search?: string
  category_id?: string
  page?: number
  limit?: number
}) {
  const supabase = createClient()
  let query = supabase
    .from('products')
    .select(`
      *,
      category:categories(id, name),
      brand:brands(id, name),
      tax_rate:tax_rates(id, code, rate, treatment),
      product_variants(id, variant_sku, attributes, selling_price, is_active,
        inventory_stock(qty_on_hand, qty_reserved, avg_cost))
    `, { count: 'exact' })
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  if (params.search) query = query.ilike('name', `%${params.search}%`)
  if (params.category_id) query = query.eq('category_id', params.category_id)

  const from = ((params.page ?? 1) - 1) * (params.limit ?? 20)
  query = query.range(from, from + (params.limit ?? 20) - 1)

  const { data, error, count } = await query
  if (error) throw error
  return { data: data ?? [], total: count ?? 0 }
}
```

### 5.4 Query Keys

```typescript
// lib/query-keys.ts — matches Rayn queryKeys pattern
export const queryKeys = {
  auth: { session: () => ['auth', 'session'] as const },
  catalog: {
    all: () => ['catalog'] as const,
    products: (params?: object) => ['catalog', 'products', params] as const,
    categories: () => ['catalog', 'categories'] as const,
    taxRates: () => ['catalog', 'tax-rates'] as const,
    brands: () => ['catalog', 'brands'] as const,
  },
  inventory: {
    all: () => ['inventory'] as const,
    stock: (params?: object) => ['inventory', 'stock', params] as const,
    movements: (params?: object) => ['inventory', 'movements', params] as const,
  },
  pos: {
    all: () => ['pos'] as const,
    session: () => ['pos', 'cash-session'] as const,
    products: (params?: object) => ['pos', 'products', params] as const,
  },
  customers: {
    all: () => ['customers'] as const,
    list: (params?: object) => ['customers', 'list', params] as const,
  },
  purchasing: {
    all: () => ['purchasing'] as const,
    suppliers: () => ['purchasing', 'suppliers'] as const,
    orders: (params?: object) => ['purchasing', 'orders', params] as const,
  },
  transactions: {
    all: () => ['transactions'] as const,
    list: (params?: object) => ['transactions', 'list', params] as const,
    detail: (id: string) => ['transactions', 'detail', id] as const,
  },
  reports: { all: () => ['reports'] as const },
  dashboard: { all: () => ['dashboard'] as const },
  users: { all: () => ['users'] as const, list: () => ['users', 'list'] as const },
}
```

### 5.5 Catalog Module Components

Port these files from Rayn with `[ADAPT]` pattern (router + data layer only):

| Rayn component | TRDNT path | Change |
|---------------|-----------|--------|
| `CatalogModulePage.tsx` | `components/modules/catalog/CatalogModulePage.tsx` | `[ADAPT]` data hooks |
| `CatalogProductsTable.tsx` | same path | `[ADAPT]` data hooks |
| `CatalogProductsToolbar.tsx` | same path | `[COPY]` (pure UI) |
| `catalog-product-columns.tsx` | same path | `[ADAPT]` minimal |
| `UnifiedProductDialog.tsx` | same path | `[ADAPT]` Server Action mutation |
| `CatalogCategoryDialog.tsx` | same path | `[ADAPT]` Server Action |
| `parts/ProductDetailsTab.tsx` | same path | `[COPY]` |
| `parts/InventorySetupTab.tsx` | same path | `[COPY]` |
| `parts/StockAdjustmentTab.tsx` | same path | `[ADAPT]` Route Handler call |

### 5.6 Server Actions Pattern (catalog mutations)

```typescript
// app/(app)/catalog/actions.ts
'use server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { productWriteSchema } from '@/lib/schemas/catalog.schema'

export async function createProduct(formData: unknown) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // Server-side permission check (belt and suspenders beyond RLS)
  const role = user.app_metadata?.user_role
  if (!['admin', 'superadmin'].includes(role)) throw new Error('Forbidden')

  const parsed = productWriteSchema.safeParse(formData)
  if (!parsed.success) throw new Error(parsed.error.message)

  const { data, error } = await supabase.from('products').insert(parsed.data).select().single()
  if (error) throw error

  revalidatePath('/catalog')
  return data
}
```

### 5.7 Inventory Stock Adjust Route Handler

```typescript
// app/api/inventory/adjust/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase/server'
import { stockAdjustSchema } from '@/lib/schemas/inventory.schema'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const perms: string[] = user.app_metadata?.permissions ?? []
  if (!perms.includes('inventory:adjust')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json()
  const parsed = stockAdjustSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const adminClient = createServiceRoleClient()
  const { error } = await adminClient.rpc('adjust_stock', {
    _variant_id: parsed.data.variant_id,
    _warehouse_id: parsed.data.warehouse_id,
    _qty_change: parsed.data.qty_change,
    _reason: parsed.data.reason,
    _performed_by: user.id,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 422 })
  return NextResponse.json({ success: true })
}
```

### 5.8 IndexedDB Catalog Sync

```typescript
// lib/offline/catalog.ts
import { openDB } from 'idb'
import type { TRDNTOfflineDB } from './db'

export async function syncCatalogForOffline() {
  const { createClient } = await import('@/lib/supabase/client')
  const supabase = createClient()
  const db = await openTRDNTDB()

  const [products, categories] = await Promise.all([
    supabase.from('products').select('id,name,sku,selling_price,category_id,product_variants(id,variant_sku,selling_price,inventory_stock(qty_on_hand)),product_barcodes(barcode)').eq('is_active', true).is('deleted_at', null),
    supabase.from('categories').select('id,name').eq('is_active', true).is('deleted_at', null),
  ])

  const tx = db.transaction(['products', 'categories'], 'readwrite')
  await Promise.all([
    ...( products.data ?? []).map(p => tx.objectStore('products').put(p)),
    ...(categories.data ?? []).map(c => tx.objectStore('categories').put(c)),
  ])
  await tx.done
}
```

### Phase 2 Gate Check

- [x] Admin can create a product with variants; stock row auto-created in MAIN warehouse
- [x] Staff can view catalog but cannot see `cost_price` (RLS view gate)
- [x] Stock adjust RPC refuses qty that would go negative (returns 422)
- [x] Catalog syncs to IndexedDB on login (verified in DevTools → IndexedDB)
- [ ] Trigram search on product name works — `pg_trgm` indexes in migration; toolbar search UX not verified

---

## Part 6 — Phase 3: POS Core (MVP)

**Goal:** Full cashier workflow works online and offline. App is installable.  
**Duration:** 5–7 days  
**This is the MVP milestone.**

### 6.1 `complete_checkout()` Postgres Function

```sql
-- supabase/migrations/0010_rpc_functions.sql (checkout section)
create or replace function public.complete_checkout(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _cashier_id     uuid := (payload->>'cashier_id')::uuid;
  _session_id     uuid := (payload->>'cash_session_id')::uuid;
  _offline_id     text := payload->>'offline_id';
  _override_token text := payload->>'override_token';
  _txn_id         uuid;
  _txn_number     text;
  _total          numeric(14,4) := 0;
  _tender         numeric(14,4) := (payload->>'amount_tendered')::numeric;
  _existing       sales_transactions%rowtype;
  _line           jsonb;
  _stock          inventory_stock%rowtype;
  _attempt        int := 0;
begin
  -- 1. Idempotency check
  if _offline_id is not null then
    select * into _existing from sales_transactions where offline_id = _offline_id limit 1;
    if found then
      return jsonb_build_object('transaction_id', _existing.id, 'transaction_number', _existing.transaction_number, 'idempotent', true);
    end if;
  end if;

  -- 2. Lock and validate cash session
  perform id from cash_sessions where id = _session_id and status = 'open' and cashier_id = _cashier_id for update;
  if not found then raise exception 'invalid_session' using errcode = 'P0001'; end if;

  -- 3. Lock inventory stock rows (all at once to prevent deadlock)
  for _line in select * from jsonb_array_elements(payload->'lines') loop
    select * into _stock from inventory_stock
      where product_variant_id = (_line->>'variant_id')::uuid for update;

    if not found or (_stock.qty_on_hand - _stock.qty_reserved) < (_line->>'qty')::numeric then
      raise exception 'insufficient_stock:variant=%', (_line->>'variant_id') using errcode = 'P0002';
    end if;
  end loop;

  -- 4. Generate unique transaction number
  loop
    _txn_number := 'TXN-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('txn_seq')::text, 4, '0');
    begin
      insert into sales_transactions (transaction_number, warehouse_id, cash_session_id, cashier_id,
        customer_id, customer_name, status, offline_id)
      values (_txn_number,
        (select id from warehouses where is_default = true and is_pos_location = true limit 1),
        _session_id, _cashier_id,
        nullif(payload->>'customer_id', '')::uuid,
        coalesce(payload->>'customer_name', 'Walk-in'),
        'pending', _offline_id)
      returning id into _txn_id;
      exit;
    exception when unique_violation then
      _attempt := _attempt + 1;
      if _attempt >= 5 then raise; end if;
    end;
  end loop;

  -- 5. Insert line items + deduct stock
  for _line in select * from jsonb_array_elements(payload->'lines') loop
    -- (compute discount, tax, insert item, deduct stock, insert movement)
    -- Full implementation in supabase/migrations/0010_rpc_functions.sql
  end loop;

  -- 6. Validate tender + insert payment
  select sum(line_total) into _total from sales_transaction_items where sales_transaction_id = _txn_id;
  if _tender < _total then raise exception 'insufficient_tender' using errcode = 'P0003'; end if;

  -- 7. Complete transaction
  update sales_transactions
  set status = 'completed', total_amount = _total, amount_tendered = _tender, change_given = _tender - _total
  where id = _txn_id;

  return jsonb_build_object('transaction_id', _txn_id, 'transaction_number', _txn_number, 'total', _total, 'change', _tender - _total);
end;
$$;
```

### 6.2 Checkout Route Handler

```typescript
// app/api/pos/checkout/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient, createServiceRoleClient } from '@/lib/supabase/server'
import { checkoutSchema } from '@/lib/schemas/checkout.schema'
import { verifyOverrideToken } from '@/lib/override-token'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const perms: string[] = user.app_metadata?.permissions ?? []
  if (!perms.includes('pos:sell')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json()
  const parsed = checkoutSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { lines, override_token, amount_tendered, ...rest } = parsed.data

  // Validate override token if any line has discount above staff ceiling
  const role = user.app_metadata?.user_role
  if (role === 'staff') {
    const { data: profile } = await createServiceRoleClient()
      .from('profiles').select('max_discount_pct').eq('id', user.id).single()
    const maxPct = profile?.max_discount_pct ?? 0
    const needsOverride = lines.some(l => (l.discount_type === 'percentage' ? l.discount_value : 0) > maxPct)

    if (needsOverride) {
      if (!override_token) return NextResponse.json({ error: 'manager_override_required' }, { status: 403 })
      const cartHash = computeCartHash(lines)
      if (!verifyOverrideToken(override_token, cartHash)) {
        return NextResponse.json({ error: 'invalid_override_token' }, { status: 403 })
      }
    }
  }

  const adminClient = createServiceRoleClient()
  const { data, error } = await adminClient.rpc('complete_checkout', {
    payload: { ...rest, lines, amount_tendered, cashier_id: user.id, override_token }
  })

  if (error) {
    if (error.message.includes('insufficient_stock')) return NextResponse.json({ error: 'out_of_stock', detail: error.message }, { status: 422 })
    if (error.message.includes('invalid_session')) return NextResponse.json({ error: 'session_not_open' }, { status: 409 })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
```

### 6.3 POS Module Components (adapted from Rayn)

Port all files from `K:\Rayn-Motoparts-POS\apps\web\src\components\modules\pos\`:

| File | Adaptation |
|------|-----------|
| `PosModulePage.tsx` | `[ADAPT]` — replace router; wire to Supabase hooks |
| `hooks/usePosCart.ts` | `[COPY]` — pure local state, no deps |
| `hooks/usePosCheckout.ts` | `[ADAPT]` — POST to `/api/pos/checkout` instead of Axios |
| `hooks/usePosSession.ts` | `[ADAPT]` — Supabase queries + Server Actions |
| `hooks/usePosPageController.tsx` | `[ADAPT]` — Supabase product search |
| `components/ProductSearchPanel.tsx` | `[ADAPT]` — offline-aware search |
| `components/ProductCard.tsx` | `[COPY]` |
| `components/CartPanel.tsx` | `[COPY]` |
| `components/CheckoutSheet.tsx` | `[ADAPT]` — call `usePosCheckout` |
| `components/ManagerOverrideModal.tsx` | `[ADAPT]` — POST to `/api/pos/verify-pin` |
| `components/CartLineDiscountEditor.tsx` | `[COPY]` |
| `components/CashSessionStatus.tsx` | `[ADAPT]` — Supabase query |
| `components/OpenSessionDialog.tsx` | `[ADAPT]` — Server Action |
| `components/CloseSessionDialog.tsx` | `[ADAPT]` — Server Action + `closeSession.utils.ts` |
| `components/PosCustomerPicker.tsx` | `[ADAPT]` — Supabase query |
| `components/PosWorkspaceLayout.tsx` | `[COPY]` |
| `components/PosMobileCartBar.tsx` | `[COPY]` |
| `components/AddToCartToast.tsx` | `[COPY]` |
| `closeSession.utils.ts` | `[COPY]` |

### 6.4 Offline Checkout Queue

```typescript
// lib/offline/sync.ts
import { openTRDNTDB } from './db'
import { toast } from 'sonner'

export async function syncPendingSales() {
  const db = await openTRDNTDB()
  const pending = await db.getAllFromIndex('pendingSales', 'by-created')
  if (pending.length === 0) return

  toast.loading(`Syncing ${pending.length} offline sale(s)...`, { id: 'sync' })
  let synced = 0

  for (const sale of pending) {
    try {
      const res = await fetch('/api/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sale.payload),
      })
      if (res.ok) {
        await db.delete('pendingSales', sale.id)
        synced++
      }
    } catch {
      // Network still unavailable — will retry on next reconnect
    }
  }

  toast.dismiss('sync')
  if (synced > 0) toast.success(`${synced} offline sale(s) synced`)
}

// Register in app layout
if (typeof window !== 'undefined') {
  window.addEventListener('online', syncPendingSales)
  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    navigator.serviceWorker.ready.then(sw => sw.sync.register('sync-pending-sales'))
  }
}
```

### Phase 3 Gate Check (MVP)

- [ ] Cashier can open a cash session
- [ ] Product/barcode search returns results online and offline (from IndexedDB)
- [ ] Cart calculates line totals, discounts, and tax correctly
- [ ] Manager override modal appears when staff discount exceeds `max_discount_pct`; override token verified
- [ ] Checkout succeeds; inventory decrements; receipt shows correct totals
- [ ] Same checkout with same `offline_id` returns existing transaction (idempotent)
- [ ] Checkout offline: queued to IndexedDB; syncs on reconnect; inventory updates
- [ ] Cash session close shows correct expected vs counted variance
- [ ] Vehicle fitment lookup returns parts matching make/model/year
- [ ] PWA installs from browser banner on mobile

**MVP is complete when all Phase 3 gate checks pass.**

---

## Part 7 — Phase 4: Customers

**Duration:** 2 days

### 7.1 Migration

See strategy doc §5.2 for `customers` and `customer_addresses` table definitions.

RLS policies: customers can only be read/written by users with `customers:read`/`customers:write`.

### 7.2 Auto-code Postgres Function

```sql
create or replace function public.generate_customer_code() returns text language plpgsql as $$
declare _code text; _n int;
begin
  select count(*) + 1 into _n from customers;
  _code := 'CUST-' || lpad(_n::text, 4, '0');
  while exists (select 1 from customers where customer_code = _code) loop
    _n := _n + 1;
    _code := 'CUST-' || lpad(_n::text, 4, '0');
  end loop;
  return _code;
end;
$$;

create trigger trg_set_customer_code
  before insert on customers
  for each row when (new.customer_code is null)
  execute function generate_customer_code_trigger();
```

### 7.3 Module Components

Port from Rayn `components/modules/customers/`:
- `CustomersModulePage.tsx` — `[ADAPT]`
- `CustomerDialog.tsx` — `[ADAPT]` (Server Action)
- `CustomerDetailDrawer.tsx` — `[ADAPT]`

### Phase 4 Gate Check

- [ ] Customer created with auto-code `CUST-0001`
- [ ] POS customer picker searches by name and phone
- [ ] Customer transaction history shows all linked sales
- [ ] Staff cannot create customer without `customers:write` (RLS rejects)

---

## Part 8 — Phase 5: Purchasing

**Duration:** 3 days

### 8.1 `receive_purchase_order()` Route Handler

```typescript
// app/api/purchasing/receive/route.ts
// Validates session, permission (admin/superadmin only), Zod-parses payload,
// calls adminClient.rpc('receive_purchase_order', { po_id, receiving_lines, received_by: user.id })
// Returns 422 with error.message on business rule violations (over-receive, etc.)
```

### 8.2 Module Components

Port from Rayn `components/modules/purchasing/`:
- `PurchasingModulePage.tsx` — `[ADAPT]`
- `SuppliersTab.tsx` + `SupplierDialog.tsx` — `[ADAPT]`
- `PurchaseOrdersTab.tsx` + `PurchaseOrderDialog.tsx` — `[ADAPT]` (archived in Rayn, rebuild active)
- `ReceivingDialog.tsx` — `[ADAPT]` (calls `/api/purchasing/receive`)

### Phase 5 Gate Check

- [ ] Staff cannot access `/purchasing` (middleware blocks, 403 on API)
- [ ] Admin creates supplier → PO → receives items
- [ ] Stock increases after receiving; `avg_cost` recalculates correctly
- [ ] Over-receiving returns 422

---

## Part 9 — Phase 6: Returns, Transactions, Reports, Dashboard

**Duration:** 4–5 days

### 9.1 Returns Route Handler

```typescript
// app/api/pos/return/route.ts
// Validates permissions (returns:create), Zod-parses payload,
// calls adminClient.rpc('process_return', { payload })
// Returns the return record JSON
```

### 9.2 Module Components

| Module | Port approach |
|--------|--------------|
| `returns/` | Port `ReturnsModulePage.tsx` + `ProcessReturnDialog.tsx` — `[ADAPT]` |
| `transactions/` | Port all files — `[ADAPT]` (Supabase query replaces Axios) |
| `reports/` | Port `ReportsModulePage.tsx` + `ReportsExportPanel.tsx` — `[ADAPT]` |
| `reports/exports/*.tsx` | PDF generation moved to Supabase Edge Function — `[NEW]` for Edge; UI `[COPY]` |
| `dashboard/` | `DashboardModulePage.tsx` — convert to RSC with Suspense streaming |

### 9.3 Dashboard as RSC

```tsx
// app/(app)/dashboard/page.tsx
import { Suspense } from 'react'
import { DashboardKPIStrip } from '@/components/modules/dashboard/DashboardKPIStrip'
import { DashboardSkeleton } from '@/components/modules/dashboard/DashboardSkeleton'

export default function DashboardPage() {
  return (
    <div className="space-y-6 p-6">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardKPIStrip />          {/* async RSC — reads from Supabase server-side */}
      </Suspense>
      {/* more Suspense-wrapped panels */}
    </div>
  )
}
```

### 9.4 PDF via Supabase Edge Function

```typescript
// supabase/functions/generate-pdf/index.ts
import { serve } from 'https://deno.land/std/http/server.ts'
// Use 'jsr:@pdf-lib/pdf-lib' or 'npm:@react-pdf/renderer' Deno-compatible build
// Returns PDF bytes as application/pdf response
// Stores to Supabase Storage if requested; returns signed URL
```

### Phase 6 Gate Check

- [ ] Return: proportional refund calculated correctly; restock optional; cash refund requires open session
- [ ] Transaction list filterable by date range, status, cashier
- [ ] Dashboard KPIs load via streaming (skeleton → data)
- [ ] CSV export downloads correctly
- [ ] Void transaction (admin only) restores stock

---

## Part 10 — Phase 7: Admin Parity + System

**Duration:** 4–5 days

Port remaining Rayn modules with `[ADAPT]` pattern:

| Module | Key work |
|--------|---------|
| `users/` | Full user table, invite (Supabase Admin API via Edge Function), deactivate, reset password, manager PIN reset |
| `users/parts/RolePermissionsMatrix.tsx` | `[ADAPT]` — update via `role_permissions` table with Server Action |
| `system-audit/` | `[ADAPT]` — reads `audit_logs` table with Supabase |
| `system-health/` | `[NEW]` simplified — checks DB connectivity, RLS status, warehouse config |
| `receipts/` | Port all receipt/print components — `[ADAPT]` data source |
| `settings/` | `SettingsModulePage.tsx` + all tab panels — `[ADAPT]` |
| Vehicle CRUD | Add admin UI for `vehicle_makes`/`vehicle_models`/`product_vehicle_fitments` |

### Phase 7 Gate Check

- [ ] Superadmin can invite new admin via email; new user logs in and gets correct role
- [ ] Superadmin can edit staff role permissions; change reflected immediately after next login
- [ ] Audit log viewer shows all tracked operations (checkout, adjust, return, override)
- [ ] Business profile updates correctly; prints on receipt
- [ ] System health page shows green for all checks

---

## Part 11 — Phase 8: Hardening + Production

**Duration:** 3–5 days

### 11.1 Playwright E2E Suite

```typescript
// tests/e2e/pos-flow.spec.ts
import { test, expect } from '@playwright/test'

test.describe('POS MVP Flow', () => {
  test('cashier can complete a sale and inventory decrements', async ({ page }) => {
    await page.goto('/login')
    await page.fill('[name=email]', process.env.TEST_CASHIER_EMAIL!)
    await page.fill('[name=password]', process.env.TEST_CASHIER_PASSWORD!)
    await page.click('[type=submit]')
    await page.waitForURL('/pos')

    // Open session
    await page.click('text=Open Session')
    await page.fill('[name=opening_balance]', '1000')
    await page.click('text=Open Cash Session')

    // Search product
    await page.fill('[placeholder*=Search]', 'Brake Pad')
    await page.click('.product-card >> nth=0')
    await expect(page.locator('.cart-total')).not.toHaveText('₱0.00')

    // Checkout
    await page.click('text=Checkout')
    await page.fill('[name=amount_tendered]', '500')
    await page.click('text=Complete Sale')
    await expect(page.locator('text=Sale Complete')).toBeVisible()

    // Verify stock decremented via API
    // ...
  })
})
```

### 11.2 RLS Negative Tests

```typescript
// tests/unit/rls.test.ts — using Supabase test helpers
test('staff cannot read cost_price', async () => {
  const staffClient = createClientWithJWT(staffJWT)
  const { data } = await staffClient.from('products').select('cost_price').limit(1)
  // RLS view should return null for cost_price
  expect(data?.[0]?.cost_price).toBeNull()
})

test('staff cannot insert to purchasing_purchase_orders', async () => {
  const staffClient = createClientWithJWT(staffJWT)
  const { error } = await staffClient.from('purchase_orders').insert({ ... })
  expect(error?.code).toBe('42501') // insufficient_privilege
})
```

### 11.3 Concurrency Test

```typescript
// tests/unit/checkout-concurrency.test.ts
test('concurrent checkouts for last unit: only one succeeds', async () => {
  // Set stock to qty=1
  // Fire two simultaneous checkouts for qty=1 of same variant
  const [r1, r2] = await Promise.allSettled([
    fetch('/api/pos/checkout', { method: 'POST', body: JSON.stringify(payload) }),
    fetch('/api/pos/checkout', { method: 'POST', body: JSON.stringify(payload) }),
  ])
  const statuses = [r1, r2].map(r => r.status === 'fulfilled' ? r.value.status : 500)
  expect(statuses).toContain(200)
  expect(statuses).toContain(422) // insufficient_stock
})
```

### 11.4 Lighthouse CI

```yaml
# .github/workflows/lighthouse.yml
- uses: treosh/lighthouse-ci-action@v11
  with:
    urls: |
      https://trdnt-pos.pages.dev/login
    budgetPath: './lighthouse-budget.json'
    uploadArtifacts: true
```

```json
// lighthouse-budget.json
[
  { "path": "/login", "timings": [
    { "metric": "largest-contentful-paint", "budget": 2500 },
    { "metric": "cumulative-layout-shift", "budget": 0.1 },
    { "metric": "total-blocking-time", "budget": 300 }
  ], "scores": [
    { "category": "performance", "minScore": 85 },
    { "category": "accessibility", "minScore": 95 }
  ]}
]
```

### 11.5 Production Cloudflare Setup

```bash
# Create production Pages project
wrangler pages project create trdnt-pos

# Set production secrets
wrangler pages secret put SUPABASE_SERVICE_ROLE_KEY --project-name=trdnt-pos
wrangler pages secret put OVERRIDE_SECRET --project-name=trdnt-pos

# Deploy
wrangler pages deploy .vercel/output/static --project-name=trdnt-pos --branch=main

# Add custom domain in Cloudflare Dashboard → Pages → trdnt-pos → Custom domains
```

### 11.6 Supabase Production Checklist

- [ ] RLS enabled on all tables (verify with `select tablename, rowsecurity from pg_tables where schemaname = 'public'`)
- [ ] All Postgres functions are `SECURITY DEFINER` with `set search_path = public`
- [ ] `custom_access_token_hook` enabled in Supabase Dashboard → Auth → Hooks
- [ ] Email templates customized (invite, reset password) with TRDNT branding
- [ ] Supabase Auth rate limits confirmed (login: 10/min, reset: 5/hr)
- [ ] DB `pg_trgm` extension enabled
- [ ] All migrations applied in order via `supabase db push`
- [ ] Seed data applied (roles, permissions, payment methods, warehouse, tax rates)

### Phase 8 Gate Check

- [ ] All Playwright E2E tests pass on production URL
- [ ] RLS negative tests pass
- [ ] Concurrent checkout test: only one wins, other gets 422
- [ ] Lighthouse scores: Performance ≥ 85, Accessibility ≥ 95 on login page
- [ ] PWA installable on Android Chrome and Safari (iOS 16.4+)
- [ ] Service Worker caches app shell; POS works offline for 30+ minutes
- [ ] No `console.error` in production build

---

## Part 12 — Developer Workflow

### Daily workflow

```bash
# Start local dev
npm run dev                          # Next.js dev server at localhost:3000

# Supabase local (optional — can use remote free project during dev)
npx supabase start                   # Local Postgres + Auth at localhost:54321
npx supabase db reset                # Reset local DB and re-apply migrations

# Apply new migration
npx supabase migration new <name>    # Creates supabase/migrations/NNNN_<name>.sql
npx supabase db push                 # Push to remote project
npx supabase gen types typescript --project-id <id> > types/database.types.ts

# Quality checks before push
npm run type-check && npm run lint && npm run test
```

### Branching strategy

```
main           → production Cloudflare deploy (auto)
dev            → staging Cloudflare preview deploy
feature/*      → PR preview deploys (Cloudflare auto-creates preview URL per branch)
```

### Migration naming convention

```
0001_auth_rbac.sql
0002_reference_data.sql
0003_catalog.sql
0004_vehicles.sql
0005_inventory.sql
0006_pos.sql
0007_customers.sql
0008_purchasing.sql
0009_rls_policies.sql
0010_rpc_functions.sql
0011_triggers_audit.sql
0012_indexes.sql
```

---

## Part 13 — TypeScript Conventions

```typescript
// types/database.types.ts — generated by Supabase CLI, never edit manually
// types/app.types.ts — app-specific extended types

// All components: strict TypeScript, no `any`
// Props interfaces above the component, exported
// Zod schemas as the single source of truth for shape

// Pattern for data fetching hooks
export function useProducts(params: ProductQueryParams) {
  return useQuery({
    queryKey: queryKeys.catalog.products(params),
    queryFn: () => getProducts(params),
    placeholderData: keepPreviousData,  // smooth pagination
  })
}

// Pattern for mutations (invalidate related keys)
export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.catalog.all() })
    },
  })
}
```

---

## Part 14 — Quality Standards

| Standard | Requirement |
|----------|------------|
| TypeScript | `strict: true`; no `any`; all props typed |
| Linting | ESLint clean; no suppression without comment |
| Function size | < 50 lines |
| File size | < 800 lines |
| RLS | Enabled on every table; tested with negative tests |
| Input validation | Zod on every Server Action + Route Handler input |
| Error handling | All errors surfaced to UI (toast); no silent swallows; no stack traces exposed |
| Loading states | Every data fetch has skeleton |
| Empty states | Every list has `PageEmptyState` |
| Error states | Every query has `PageErrorState` with retry |
| Accessibility | All interactive elements: keyboard nav, ARIA labels, focus ring |
| Commits | Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `chore:`, `docs:` |
| PR gate | Type-check + lint + unit tests must pass before merge |

---

## Summary: Phase Timeline

| Phase | Goal | Duration | Gate | Status (2026-08-06) |
|-------|------|----------|------|---------------------|
| 0 | Deployable shell + auth + PWA installable | 3–5 days | Build passes; installable | **~85%** — deploy stub remains |
| 1 | All roles functional; RBAC enforced; PIN working | 3–4 days | All 3 roles log in correctly | **~90%** — hook is manual |
| 2 | Catalog + inventory fully managed | 4–5 days | Stock adjust atomic | **~75%** — no vehicle UI |
| **3** | **POS MVP — sell online and offline** | **5–7 days** | **MVP gate: full cashier workflow** | **Not started** ← next |
| 4 | Customers | 2 days | Customer linked to sale | Not started |
| 5 | Purchasing | 3 days | Receive PO → stock updates | Placeholder page only |
| 6 | Returns + Transactions + Reports + Dashboard | 4–5 days | Return + void working | Not started |
| 7 | Admin parity + system tools | 4–5 days | Users module complete | Partial — users done in Phase 1 |
| 8 | Hardening + Production | 3–5 days | E2E + Lighthouse + production deploy | Not started |

**Estimated total: 6–8 weeks to full parity**  
**Elapsed:** ~Phases 0–2 (~2–3 weeks of planned work) · **Remaining:** ~4–6 weeks (Phases 3–8)
