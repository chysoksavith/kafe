---
type: domain
last_verified: 2026-12-12
tags: [domain, places, pins, sharing]
---

# 20 — Place Pin & Sharing Domain Model

Back to [[00-Index]]

## Core User Goal
Users register/log in via public auth, view a full-screen map of **favorite places** (cafés, food spots, and any custom location), filter by **All / Nearby / Saved** (and category), search by name or neighborhood, switch map layers (including **Satellite**), **drop custom pins**, **save** spots to their personal list, and **share** pins with other users.

## Current State
- **Auth & RBAC (`app/api/prisma/schema.prisma`):** `User`, `Role` (`isDefault` for public registration), `Permission`, and `RolePermission` are implemented with `auth`, `users`, and `roles` modules.
- **Places & Pins (`app/api/src/modules/places/`):** `Place` (`PlaceVisibility` `PUBLIC` | `PRIVATE`, `lat`/`lng` with `CHECK` constraints, `pg_trgm` GIN search index, `Category` relation) + `SavedPlace` (`userId`, `placeId`, `createdAt`) + `PlaceShare` (`placeId`, `sharedById`, `sharedWithId`, `createdAt`) + `Plan` (`free`, `pro`, `unlimited` user quotas) + `PlacePolicy` + `GET/POST/PATCH/DELETE /places`, `POST/DELETE /places/:id/save`, `POST/DELETE /places/:id/share`, `GET /places/:id/shares`, `GET /users/me/usage` with `bbox` pagination.
- **Frontend Model (`app/web/app/types/map.ts`):** `Place`, `PlaceShareItem`, and `UserUsage` managed in `app/web/app/composables/usePlaces.ts`, `app/web/app/composables/useSavedPlaces.ts`, `app/web/app/composables/usePlaceShare.ts`, and `app/web/app/composables/useUsage.ts` with `PlaceFormModal.vue` for dropping/editing pins and `SpotDetailCard.vue` for sharing.

## Planned Backend Model (`app/api/prisma/schema.prisma`)
Next steps tracked in `docs/core-features.md`:
- `PlaceShare`: (`id`, `placeId`, `sharedById`, `sharedWithId`, `createdAt`) for direct user-to-user sharing.
- `Attachment` + `PlaceImage`: generic image storage with `sharp` WebP/EXIF stripping.
