---
type: domain
last_verified: 2026-12-11
tags: [domain, places, pins, sharing]
---

# 20 — Place Pin & Sharing Domain Model

Back to [[00-Index]]

## Core User Goal
Users register/log in via public auth, view a full-screen map of **favorite places** (cafés, food spots, and any custom location), filter by **All / Nearby / Saved** (and category), search by name or neighborhood, switch map layers (including **Satellite**), **drop custom pins**, **save** spots to their personal list, and **share** pins with other users.

## Current State
- **Auth & RBAC (`app/api/prisma/schema.prisma`):** `User`, `Role` (`isDefault` for public registration), `Permission`, and `RolePermission` are implemented with `auth`, `users`, and `roles` modules.
- **Frontend Model (`app/web/app/types/map.ts`):** `CafeSpot` (`id`, `name`, `neighborhood`, `notes`, `coordinates: [lng, lat]`, `saved: boolean`, `isCustom?: boolean`) managed in `app/web/app/composables/useMapSpots.ts`.

## Planned Backend Model (`app/api/prisma/schema.prisma`)
When persisting pins, saves, and shares to PostgreSQL:
- `Place` (or `Pin`): `id` (cuid), `name`, `category` (`cafe`, `food`, `spot`, `other`), `neighborhood`, `notes`, `lat` (Float), `lng` (Float), `visibility` (`PUBLIC` | `PRIVATE`), `authorId` (`User`), `createdAt`, `updatedAt`.
- `SavedPlace`: join table (`userId`, `placeId`, `createdAt`) so each user maintains their own saved spots from public or shared pins.
- `PlaceShare`: (`id`, `placeId`, `sharedById`, `sharedWithId`, `createdAt`) for direct user-to-user sharing, alongside shareable URLs for public pins.
- **NestJS Module:** `places` (or `pins`) module in `app/api/src/modules/` injecting `PrismaService`, wired to `useMapSpots.ts` via `useApi.ts`.
