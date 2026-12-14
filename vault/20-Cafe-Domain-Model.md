---
type: domain
last_verified: 2026-12-14
tags: [domain, places, pins, sharing, collections]
---

# 20 — Place Pin & Sharing Domain Model

Back to [[00-Index]]

## Core User Goal
Users register/log in via public auth, view a full-screen map of **favorite places** (cafés, food spots, and any custom location), filter by **All / Nearby / Saved** and dynamic categories, search by name or neighborhood (with saved search history), switch map layers (Light / Street / Satellite), **drop custom pins**, upload photos, organize **collections**, **save** spots to their personal list, and **share** pins with other users.

## Implemented Prisma Models (`app/api/prisma/schema.prisma`)
- **Auth, RBAC & Quotas:** `User` (with `customMaxPlaces`, `customMaxAttachmentsPerPlace`), `Role` (`isSystem`, `isDefault` for public registration), `Permission`, `RolePermission`, `Plan` (`free`, `pro`, `unlimited` quotas).
- **Places & Discovery:** `Category` (`slug`, `nameEn`, `nameKm`, `icon`, `color`, `sortOrder`, `isDefault`, `isActive`), `Place` (`PlaceVisibility` `PUBLIC` | `PRIVATE`, `neighborhood`, `notes`, `lat`/`lng`, `tags` GIN-indexed `String[]`, `categoryId`, `authorId`), `SearchHistory` (`userId`, `query`).
- **Saving, Sharing & Collections:** `SavedPlace` (`userId`, `placeId`), `PlaceShare` (`placeId`, `sharedById`, `sharedWithId`), `Collection` (`name`, `description`, `visibility`, `authorId`), `CollectionPlace` (`collectionId`, `placeId`, `sortOrder`).
- **Media:** `Attachment` (`storageKey`, `mimeType`, `sizeBytes`, `width`, `height`, `uploadedById`), `PlaceImage` (`placeId`, `attachmentId`, `sortOrder`, `altText`).
- **Observability:** `ActivityLog` (`userId`, `action`, `targetType`, `targetId`, `summary`, `metadata`, `ipAddress`), `ErrorLog` (`source` `API` | `WEB`, `level`, `statusCode`, `method`, `path`, `message`, `stack`, `context`, `telegramSent`).

## Implemented API Modules (`app/api/src/modules/`)
- **Auth (`auth`):** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`.
- **Places (`places`):** `PlacePolicy` + `GET/POST /places`, `GET/PATCH/DELETE /places/:id`, `PATCH /places/:id/attachments/order`, `POST/DELETE /places/:id/save`, `POST/GET /places/:id/share(s)`, `DELETE /places/:id/share/:userId` (with `bbox` filtering & pagination).
- **Categories (`categories`):** `GET /categories`, `GET /categories/default`, admin `POST/PATCH/DELETE /categories/:id`.
- **Collections (`collections`):** `GET/POST /collections`, `GET/PATCH/DELETE /collections/:id`, `POST/DELETE /collections/:id/places/:placeId`.
- **Attachments & Storage (`attachments`, `storage`):** `POST /attachments`, `DELETE /attachments/:id` (magic-byte check + `sharp` WebP/EXIF stripping via `LocalStorageService`).
- **Search History (`search-history`):** `GET/POST/DELETE /search-history`, `DELETE /search-history/:id`.
- **Users, Plans & Roles (`users`, `plans`, `roles`):** `GET /plans`, admin `GET /plans/all`, `POST/PATCH/DELETE /plans`, `GET /users/me/usage`, `GET /users/plans`, admin `GET /users`, `PATCH /users/:id/{role,plan,status}`, `GET/POST/PATCH/DELETE /roles`, `GET /permissions`.
- **Logs, Settings & Health (`activity-logs`, `error-logs`, `settings`, `health`):** `GET /settings/public`, admin `PATCH /settings` (`planModeEnabled`), `POST /error-logs/report`, admin `GET/POST(cleanup)/DELETE` for `/activity-logs` and `/error-logs` (+ `/stats`, optional Telegram alerts), `GET /health`.

## Frontend State (`app/web/app/`)
- Types in `app/web/app/types/map.ts` and `app/web/app/types/auth.ts`.
- Composables: `usePlaces.ts`, `useSavedPlaces.ts`, `usePlaceShare.ts`, `useCollections.ts`, `useCategories.ts`, `useAttachments.ts`, `useSearchHistory.ts`, `useUsage.ts`, `useAuth.ts`, `useApi.ts`.
