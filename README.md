# TRDNT

Serverless point-of-sale rebuild for motorcycle parts retail. Built on Next.js 15 (App Router), Supabase, and Cloudflare Pages with the **Industrial Atelier** design system.

## Documentation

- [Rebuild strategy](docs/TRDNT-rebuild-strategy.md) — architecture, zones, and migration approach
- [Implementation plan](docs/TRDNT-implementation-plan.md) — phased delivery roadmap

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root route redirects to `/dashboard`.

## Environment variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # server-only — never expose to the browser
NEXT_PUBLIC_APP_ENV=development
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build (PWA SW generated) |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |
| `npm run type-check` | TypeScript `tsc --noEmit` |
| `npm run test` | Vitest unit tests |

## Stack

- **Framework:** Next.js 15 + React 19 + TypeScript (strict)
- **Styling:** Tailwind CSS 4 + Industrial Atelier tokens
- **Data / Auth:** Supabase (PostgreSQL + RLS)
- **PWA:** `@ducanh2912/next-pwa` (disabled in development)
- **Deploy:** Cloudflare Pages via OpenNext

## Phase status

**Phase 0** — Foundation (Next.js, design system, Supabase clients, PWA, CI)  
**Phase 1** — Auth + RBAC (on `feat/phase-1-auth-rbac`)  
**Phase 2** — Catalog + Inventory (on `feat/phase-2-catalog-inventory`)

### Phase 1

- RLS on auth tables + `audit_logs` / `pin_rate_limits`
- Profile bootstrap trigger on signup
- `useAuth` / guards / role-aware app shell
- Manager PIN set + `/api/pos/verify-pin` (HMAC override token, rate-limited on failed attempts only)
- Settings page + **Users admin** (invite, role change, deactivate/reactivate, password reset)
- Dashboard permission gate indicators (`products:cost`, permission count)

### Phase 2

- Catalog schema (UOM, brands, categories, tax, products, variants, barcodes, vehicles)
- Inventory schema (warehouses, stock, movements, adjustments) + `adjust_stock` RPC
- `/catalog` and `/inventory` pages with permission-gated cost and adjust
- Offline IndexedDB catalog sync on login
- Seed: MAIN warehouse, NO_TAX, PCS, sample categories

### Required manual step (Custom Access Token Hook)

Phase 1 RBAC depends on JWT claims from the hook below. Enable it before testing invite/permission gates.

In [Supabase Dashboard → Authentication → Hooks](https://supabase.com/dashboard/project/gzwtuvsegjyjjbcyecrt/auth/hooks):

1. Enable **Custom Access Token** hook  
2. Point it to Postgres function: `public.custom_access_token_hook`  
3. Sign out and sign in again so JWT gets `user_role` + `permissions`

### Create your first admin

Dashboard → Authentication → Users → Add user, then in SQL:

```sql
update public.profiles
set role = 'superadmin',
    role_id = (select id from public.roles where name = 'superadmin')
where email = 'your@email.com';
```

Then re-login after the hook is enabled.
