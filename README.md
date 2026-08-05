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

## Phase 0 status

Foundation complete on `feat/phase-0-foundation`:

- Industrial Atelier design system + auth/app shells
- Supabase clients, middleware RBAC, migration `0001_auth_rbac` + seed
- PWA manifest/icons + production service worker
- CI quality workflow

**Still needed for live auth / deploy:** create a Supabase project, fill `.env.local`, apply migrations + seed, enable the custom access token hook, and set Cloudflare secrets for deploy.
