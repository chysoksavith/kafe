---
type: reference
last_verified: 2026-12-14
tags: [roadmap, plan, kafe, places, sharing]
---

# 70 — Kafe Build Roadmap (Step-by-Step Plan)

Back to [[00-Index]] · See also [[20-Cafe-Domain-Model]] · [[60-Crumble-Reference]]

Build tracker for **Kafe**, from the Auth + RBAC + MapLibre shell to a live, Crumble-inspired web-only café & food spot map.

---

## Current Baseline (Implemented)
- **API (`app/api/`):** `auth`, `users`, `roles`, `categories`, `places`, `collections`, `attachments`, `storage`, `search-history`, `activity-logs`, `error-logs`, `health` modules + full Prisma schema in `app/api/prisma/schema.prisma`.
- **Web (`app/web/`):** Full-screen MapLibre v6 map (`app/web/app/components/map/MapView.vue`), layer switcher, dynamic category bar, places/collections drawer, spot detail card, pin form modal, photo uploads, auth/profile pages, admin dashboard, and bilingual EN/Khmer i18n (`app/web/app/locales/en.ts`, `app/web/app/locales/km.ts`).

---

## Phase 1 — Dynamic Categories, Database & Places API (`app/api/`)

### Step 1.0: Dynamic Categories
- [x] `Category` model in `app/api/prisma/schema.prisma` (`slug`, `nameEn`, `nameKm`, `icon`, `color`, `sortOrder`, `isDefault`, `isActive`).
- [x] `categories` NestJS module (`app/api/src/modules/categories/`) with public `GET /categories` and admin CRUD.
- [x] Dynamic category loading in `app/web/` for filter pills (`MapCategoryBar.vue`) and pin form `<FormSelect>`.

### Step 1.1: Prisma Schema for Places, Saving, Sharing, Collections & Media
- [x] `Place`, `SavedPlace`, `PlaceShare`, `Attachment`, `PlaceImage`, `Plan`, `Collection`, `CollectionPlace`, `SearchHistory` models in `app/api/prisma/schema.prisma`.
- [x] Prisma client generated in `app/api/src/generated/prisma/`.

### Step 1.2: `places` & Supporting NestJS Modules
- [x] `GET/POST/PATCH/DELETE /places`, `POST/DELETE /places/:id/save`, `POST/GET/DELETE /places/:id/share(s)`, `PATCH /places/:id/attachments/order`.
- [x] `collections`, `attachments` (`sharp` WebP/EXIF stripping), and `search-history` modules.

---

## Phase 2 — Connect Map Frontend to API (`app/web/`)

### Step 2.1: Wire Map & State Composables to Backend
- [x] `app/web/app/types/map.ts` + `usePlaces.ts`, `useSavedPlaces.ts`, `usePlaceShare.ts`, `useCollections.ts`, `useAttachments.ts`, `useUsage.ts`.
- [x] Save / Unsave, Share, and Collections actions in `app/web/app/components/map/SpotDetailCard.vue`.

### Step 2.2: "Drop Pin / Add Spot" UI & Bilingual i18n
- [x] Drop-pin / "Pin a Spot" flow in `app/web/app/pages/index.vue` + `app/web/app/components/map/PlaceFormModal.vue`.
- [x] Vibe tags (`app/web/app/constants/placeTags.ts`) and bilingual EN/Khmer strings in `en.ts` and `km.ts`.

---

## Phase 3 — Crumble-Style Sharing, Discovery & Remaining Enhancements
- [x] Shareable pin links (`/?spot=<id>`) + direct user-to-user sharing modal.
- [x] Dynamic category filter pills (`MapCategoryBar.vue`) + collapsible Places/Collections drawer (`MapPlacesDrawer.vue`).
- [ ] Optional **0.1-precision rating** and **signature drink/dish note** per pin.
- [ ] **"Unvisited / Wishlist Only"** toggle when viewing friends' or public pins.

---

## Phase 4 — Polish & Launch Readiness
- [ ] Seed initial Phnom Penh / Cambodia café & food spots for first-time visitors.
- [ ] Add PWA manifest & icons in `app/web/` so mobile browser users can "Add to Home Screen" without an app store.
- [ ] Run full verification:
  - API: `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test`
  - Web: `pnpm --dir app/web build`
  - Vault: `python3 scripts/validate_vault.py`
