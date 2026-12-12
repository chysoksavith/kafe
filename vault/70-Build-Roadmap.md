---
type: reference
last_verified: 2026-12-12
tags: [roadmap, plan, kafe, places, sharing]
---

# 70 — Kafe Build Roadmap (Step-by-Step Plan)

Back to [[00-Index]] · See also [[20-Cafe-Domain-Model]] · [[60-Crumble-Reference]]

Actionable step-by-step build plan for **Kafe**, starting from the current codebase (Auth + RBAC + MapLibre UI shell) to a live, Crumble-inspired web-only café & food spot map.

---

## Current Baseline (Already Built)
- **API (`app/api/`):** `auth`, `users`, `roles`, `health` modules + `User`, `Role`, `Permission`, `RolePermission` in `app/api/prisma/schema.prisma`.
- **Web (`app/web/`):** Full-screen MapLibre v6 map (`app/web/app/components/map/MapView.vue`), layer switcher (`app/web/app/components/map/MapLayerSwitcher.vue`), spot detail card (`app/web/app/components/map/SpotDetailCard.vue`), and bilingual EN/Khmer i18n (`app/web/app/locales/en.ts`, `app/web/app/locales/km.ts`).
- **Gap:** `app/web/app/composables/useMapSpots.ts` currently starts with an empty `spots` array and no backend persistence, pin creation, saving, or sharing.

---

## Phase 1 — Dynamic Categories, Database & Places API (`app/api/`)

### Step 1.0: Build Dynamic Categories First
Instead of hardcoding categories (`cafe`, `food`, `spot`), store them in PostgreSQL so admins can add/edit/reorder them anytime:
- [ ] Add `Category` model in `app/api/prisma/schema.prisma`:
  - `id` (cuid), `slug` (unique, e.g. `cafe`, `food`, `matcha`), `nameEn`, `nameKm` (bilingual EN/Khmer label), `icon` (optional icon/emoji), `color` (optional pin hex color), `sortOrder` (Int), `isActive` (Boolean), `createdAt`, `updatedAt`.
- [ ] Build `categories` NestJS module (`app/api/src/modules/categories/`):
  - `GET /categories` — Public endpoint returning active categories ordered by `sortOrder`.
  - `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` — Admin CRUD (protected by RBAC permission).
- [ ] Seed default categories (`Cafe`, `Food`, `Favorite Spot`, `Other`) with English + Khmer names.
- [ ] Load categories dynamically in `app/web/` for filter pills and the "Add Spot" category `<FormSelect>`.

### Step 1.1: Extend Prisma Schema for Places & Sharing
Update `app/api/prisma/schema.prisma`:
- [ ] Add `Place` model:
  - `id` (cuid), `name`, `categoryId` (relation to `Category`), `neighborhood`, `notes`, `lat` (Float), `lng` (Float), `visibility` (`PUBLIC` | `PRIVATE`), `rating` (Float?, optional 0.0–5.0), `signatureItem` (String?, e.g. Iced Latte), `vibeTags` (String[]), `authorId` (`User`), `createdAt`, `updatedAt`.
- [ ] Add `SavedPlace` model (wishlist / personal saved list):
  - `userId`, `placeId`, `createdAt` (composite unique `[userId, placeId]`).
- [ ] Add `PlaceShare` model (user-to-user sharing):
  - `id`, `placeId`, `sharedById`, `sharedWithId`, `createdAt`.
- [ ] Run Prisma migration and regenerate client (`app/api/src/generated/prisma/`).

### Step 1.2: Build `places` NestJS Module
Create `app/api/src/modules/places/` (following thin-controller + `.js` ESM import rules):
- [ ] `GET /places` — List places visible to the user (public + own private + shared with me), with query filters (`filter=all|saved|nearby`, `category`, `search`, `lat`, `lng`).
- [ ] `GET /places/:id` — Get single place details (for detail card & shareable link).
- [ ] `POST /places` — Create a new pin (authenticated user).
- [ ] `PATCH /places/:id` — Update own pin.
- [ ] `DELETE /places/:id` — Delete own pin.
- [ ] `POST /places/:id/save` & `DELETE /places/:id/save` — Toggle wishlist / saved state.
- [ ] `POST /places/:id/share` — Share a pin with another user (by email or user ID).
- [ ] Update `app/api/postman/kafe.postman_collection.json` and run `pnpm --dir app/api postman:sync -- --validate`.
- [ ] Verify with `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test`.

---

## Phase 2 — Connect Map Frontend to API (`app/web/`)

### Step 2.1: Wire `useMapSpots.ts` to Backend
- [ ] Update `app/web/app/types/map.ts` to match API `Place` fields (`category`, `visibility`, `rating`, `signatureItem`, `vibeTags`, `author`, `saved`).
- [ ] Update `app/web/app/composables/useMapSpots.ts` to load pins via `app/web/app/composables/useApi.ts`.
- [ ] Connect Save / Unsave button in `app/web/app/components/map/SpotDetailCard.vue` to `POST/DELETE /places/:id/save`.

### Step 2.2: Add "Drop Pin / Add Spot" UI
- [ ] Add map-click or "Pin a Spot" trigger in `app/web/app/pages/index.vue`.
- [ ] Build a clean modal/drawer using `<UiButton>` and `<FormInput>`, `<FormSelect>`, `<FormTextarea>` with fields:
  - Name, Category (loaded dynamically from `GET /categories`), Neighborhood, Notes, Visibility (`PUBLIC` / `PRIVATE`), optional Signature Drink/Dish & `0.0–5.0` rating, and Vibe Tags (e.g. `Wi-Fi`, `Quiet`, `Outlets`, `Outdoor`).
- [ ] Add all new UI strings to both `app/web/app/locales/en.ts` and `app/web/app/locales/km.ts`.

---

## Phase 3 — Crumble-Style Sharing & Discovery

### Step 3.1: Shareable Pin Links & User Sharing
- [ ] Add a **Share** button in `app/web/app/components/map/SpotDetailCard.vue`:
  - Copy direct URL (`/?spot=<id>`) so anyone opening the link centers the map on that pin.
  - Optional modal to share a private/public pin directly with another Kafe user.

### Step 3.2: Discovery & List Drawer
- [ ] Add dynamic category filter pills (from `GET /categories`) alongside `All / Nearby / Saved`.
- [ ] Add a collapsible **Spots List / Explore Drawer** on `app/web/app/pages/index.vue` so users can scroll spots like cards and click any card to fly the map to that pin.
- [ ] Optional: Add an **"Unvisited / Wishlist Only"** toggle when viewing friends' or public pins (inspired by Crumble's shared map).

---

## Phase 4 — Polish & Launch Readiness
- [ ] Seed initial Phnom Penh / Cambodia café & food spots for first-time visitors.
- [ ] Add PWA manifest & icons in `app/web/` so mobile browser users can "Add to Home Screen" without an app store.
- [ ] Run full verification:
  - API: `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test`
  - Web: `pnpm --dir app/web build`
  - Vault: `python3 scripts/validate_vault.py`
