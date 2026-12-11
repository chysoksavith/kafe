---
name: cafe-pin-feature
description: >-
  End-to-end runbook to add or update Kafe place-pin, saving, and sharing features
  (cafés, food, favorite spots) across PostgreSQL (Prisma 7), NestJS API, and Nuxt 4 MapLibre frontend.
---

# Kafe Place-Pin, Saving & Sharing Runbook

1. **Domain Check:** Read `vault/20-Cafe-Domain-Model.md` for the place-pin, saving, and user-to-user sharing domain model (public user auth is already in `app/api/src/modules/auth/`).
2. **Database (`app/api/prisma/schema.prisma`):**
   - Add/update model -> run `pnpm --dir app/api exec prisma migrate dev --name <name>` (or `prisma db push`) and `pnpm --dir app/api exec prisma generate`.
3. **NestJS API (`app/api/src/modules/`):**
   - Inject `PrismaService` (global via `PrismaModule`).
   - Use `.js` extensions on all relative TypeScript imports (`nodenext`).
   - Verify: `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test`.
4. **Frontend (`app/web/app/`):**
   - Update `types/map.ts` and `composables/useMapSpots.ts`.
   - Keep UI in `components/map/` using Tailwind v4 + DaisyUI light theme + Font Awesome, reusing `<UiButton>` and `<Form*>` components.
   - Translate all new labels in `locales/en.ts` and `locales/km.ts` via `useI18n()` (`t(...)`), reusing existing keys (e.g. `common.*`) whenever the same label already exists.
   - Verify: `pnpm --dir app/web build`.
