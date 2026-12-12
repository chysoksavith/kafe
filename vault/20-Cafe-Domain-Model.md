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
- **Places & Pins (`app/api/src/modules/places/`):** `Place` (`PlaceVisibility` `PUBLIC` | `PRIVATE`, `lat`/`lng` with `CHECK` constraints, `pg_trgm` GIN search index, `Category` relation) + `PlacePolicy` + `GET/POST/PATCH/DELETE /places` with `bbox` pagination.
- **Frontend Model (`app/web/app/types/map.ts`):** `Place` managed in `app/web/app/composables/usePlaces.ts` with `PlaceFormModal.vue` for dropping/editing pins.

## Planned Backend Model (`app/api/prisma/schema.prisma`)
Next steps tracked in `docs/core-features.md`:
- `SavedPlace`: join table (`userId`, `placeId`, `createdAt`) so each user maintains their own saved spots.
- `Plan`: user creation quotas (`maxPlaces`, `maxAttachmentsPerPlace`) for future pricing tiers.
- `PlaceShare`: (`id`, `placeId`, `sharedById`, `sharedWithId`, `createdAt`) for direct user-to-user sharing.
- `Attachment` + `PlaceImage`: generic image storage with `sharp` WebP/EXIF stripping.
