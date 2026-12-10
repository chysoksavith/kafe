---
type: domain
last_verified: 2026-12-08
tags: [domain, coffee, pins]
---

# 20 — Café Pin Domain Model

Back to [[00-Index]]

## Core User Goal
Users open Kafe to view a full-screen map of **the best coffee spots**, filter by **All / Nearby / Saved**, search by café or neighborhood, switch map layers (including **Satellite**), and **drop custom pins** for new coffee finds.

## Current Frontend Model (`app/web/app/types/map.ts`)
- `CafeSpot`: `id`, `name`, `neighborhood`, `notes`, `coordinates: [lng, lat]`, `saved: boolean`, `isCustom?: boolean`
- State & helpers live in `app/web/app/composables/useMapSpots.ts`.

## Recommended Next Backend Model (`app/api/prisma/schema.prisma`)
When persisting pins to PostgreSQL:
- `Cafe` model: `id` (cuid/uuid), `name`, `neighborhood`, `notes`, `lat` (Float), `lng` (Float), `rating` (Float?), `specialty` (String?), `hasWifi` (Boolean), `createdAt`, `updatedAt`.
- NestJS module: `app/api/src/modules/cafes/` (`cafes.module.ts`, `cafes.controller.ts`, `cafes.service.ts`) injecting `PrismaService`.
- Connect frontend `useMapSpots.ts` to `$fetch(\`\${apiBase}/cafes\`)`.
