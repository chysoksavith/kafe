---
name: cafe-pin-feature
description: >-
  End-to-end runbook to add or update Kafe coffee-pin features across PostgreSQL
  (Prisma 7), NestJS API, and Nuxt 4 MapLibre frontend.
---

# Kafe Coffee-Pin Feature Runbook

1. **Domain Check:** Read `vault/20-Cafe-Domain-Model.md` for current `CafeSpot` fields.
2. **Database (`app/api/prisma/schema.prisma`):**
   - Add/update model -> run `cd api && pnpm exec prisma migrate dev --name <name>` (or `prisma db push`) and `pnpm exec prisma generate`.
3. **NestJS API (`app/api/src/modules/`):**
   - Inject `PrismaService` (global via `PrismaModule`).
   - Use `.js` extensions on all relative TypeScript imports (`nodenext`).
   - Verify: `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test`.
4. **Frontend (`app/web/app/`):**
   - Update `types/map.ts` and `composables/useMapSpots.ts`.
   - Keep UI in `components/map/` using Tailwind v4 + DaisyUI light theme + Font Awesome.
   - Verify: `pnpm --dir app/web build`.
