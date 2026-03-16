# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev        # Start Next.js dev server

# Build
npm run build      # Production build
npm run start      # Run production server

# Code quality
npm run lint       # Biome check (lint)
npm run format     # Biome format --write
```

> There are no tests configured yet. Biome handles both linting and formatting (replaces ESLint + Prettier).

## Tech Stack

- **Framework**: Next.js 16 App Router + React 19 (React Compiler enabled)
- **Database/Auth**: Supabase (PostgreSQL + Auth via SSR cookies)
- **Styling**: Tailwind CSS v4 (PostCSS plugin)
- **State**: TanStack React Query (server state) + React Context (auth/theme)
- **Forms**: react-hook-form + Zod validation
- **Payments**: Stripe (client + server)
- **AI**: OpenAI API
- **Linting/Formatting**: Biome v2

## Architecture

### Component Structure (Atomic Design)

```
components/
  atoms/       # Primitives: Button, Input, Label, Avatar, Modal, Badge
  molecules/   # Composed: FormField, SearchBar, EventSelector
  organisms/   # Feature blocks: CreateEventForm, EventsTable, DashboardNavbar
  templates/   # Page layouts: DashboardLayout
```

### Service Layer

All database operations go through `/services/supabase/*.service.ts`. Services receive the Supabase client as a dependency and return `ServiceResult<T>`:

```ts
type ServiceResult<T> = { data: T | null; error: string | null }
```

### Type System

Three layers of types are in `/types/`:
- `database.ts` — Raw DB types (snake_case, mirrors Supabase schema)
- `entities.ts` — Domain types (camelCase, used in UI) with `toX()` mapper functions
- `index.ts` — Shared utility types (`ApiResponse<T>`, `Pagination`, etc.)

UI code always uses entity types, never raw DB types.

### API Routes

All API routes return `ApiResponse<T>`:
```ts
type ApiResponse<T> = { data: T | null; success: boolean; message?: string }
```

Server-side Supabase client is instantiated from cookies inside each route handler.

### Auth

- `lib/supabase/server.ts` — Server client (SSR, cookie-based)
- `lib/supabase/client.ts` — Browser client (singleton)
- `lib/hooks/use-auth.ts` — Hook exposing `{ user, profile, loading, signOut }`
- `proxy.ts` — Middleware protecting routes

Protected routes: `/dashboard`, `/onboarding`, `/profile`
Auth-only routes (redirect if logged in): `/login`, `/register`

### Environment Variables

Validated at runtime via Zod in `lib/constants/env.ts`. Required vars:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `OPENAI_API_KEY`
- `STRIPE_SECRET_KEY`

### Database Migrations

Migrations live in `supabase/migrations/`. Tables: `users_profiles`, `events`, `coupons`. All tables use RLS with role-based policies (`user`, `super_admin`).

### Theming

CSS variables defined in `app/globals.css`. Primary accent: `#ed295d` (red), secondary: `#ffdc2f` (yellow). Dark background: `#0b0b0b`. `next-themes` toggles the `dark` class on `<html>`.

## Key Domain Concepts

- **Dreams** — Things users want (posted by attendees)
- **Gives** — Things users offer (posted by organizers/attendees)
- **Matches** — AI-suggested pairings between Dreams and Gives (via OpenAI)
- **Events** — Created by organizers, gated by Stripe payment, support coupon codes
