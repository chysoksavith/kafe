# Kafe — Next Features Roadmap

Suggested next features for Kafe now that all 5 core milestones in [core-features.md](./core-features.md) (`Place`, `SavedPlace`, `Plan`, `PlaceShare`, `Attachment` / `PlaceImage`) are complete.

---

## Priority Overview

| # | Feature | Impact | Effort | Scope |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Curated Lists / Collections | High | Medium | DB + API + Web |
| 2 | "Shared With Me" & "My Pins" Tabs + Map Clustering | High | Small–Medium | Web (+ minor API) |
| 3 | Café & Spot Tags (Wi‑Fi, Outlets, Quiet, Parking) | Medium–High | Small–Medium | DB + API + Web |
| 4 | "Locate Me" + Distance & One-Tap Directions | Medium–High | Small | Web only |
| 5 | Quick Tips / Reactions ("Great Coffee", "Good for Work") | Medium | Medium | DB + API + Web |
| 6 | Admin Plans UI & Self-Serve Upgrade Flow | Medium | Medium–Large | API + Web (+ Billing) |

---

## 1. Curated Lists / Collections *(Recommended Next)*

Currently `SavedPlace` is a single flat list and `PlaceShare` shares one pin at a time. Collections let users organize places into named lists (e.g. *"Work-Friendly Cafés"*, *"Weekend Brunch"*) and share an entire list with one link.

- **Database (`app/api/prisma/schema.prisma`):**
  - `Collection` (`id`, `name`, `description`, `visibility` `PUBLIC` | `PRIVATE`, `authorId`, `createdAt`, `updatedAt`)
  - `CollectionPlace` (`collectionId`, `placeId`, `sortOrder`, `addedAt`)
- **API (`app/api/src/modules/`):**
  - `CollectionsModule`: `GET/POST/PATCH/DELETE /collections`, `POST/DELETE /collections/:id/places/:placeId`
  - Support `/?collection=<id>` deep-linking with `PUBLIC` / `PRIVATE` access checks.
- **Web (`app/web/app/`):**
  - Add-to-collection picker in `components/map/SpotDetailCard.vue`
  - Collection filter / list view in `components/map/MapPlacesDrawer.vue`

---

## 2. "Shared With Me" & "My Pins" Tabs + Map Clustering

Make existing `PlaceShare` pins easier to discover and keep the map readable as public pins grow.

- **Filter Tabs (`components/map/MapPlacesDrawer.vue`):**
  - Add **"Shared with me"** and **"My pins"** tabs alongside **All / Nearby / Saved**.
- **Map Clustering (`components/map/MapView.vue`):**
  - Enable MapLibre GeoJSON source clustering (`cluster: true`, `clusterMaxZoom`, `clusterRadius`) at lower zoom levels so dense areas don't overlap markers.

---

## 3. Café & Spot Tags (Wi‑Fi, Outlets, Quiet, Parking)

Add lightweight, filterable place attributes without building a full review/rating system.

- **Database (`app/api/prisma/schema.prisma`):**
  - Option A (simplest): `tags String[]` on `Place` with a GIN index.
  - Option B (structured/bilingual): `Tag` (`slug`, `nameEn`, `nameKm`) + `PlaceTag` join table.
- **Web (`app/web/app/`):**
  - Multi-select tag chips in `components/map/PlaceFormModal.vue`
  - Tag filter pills in `components/map/MapCategoryBar.vue` and display badges in `components/map/SpotDetailCard.vue`

---

## 4. "Locate Me" + Distance & One-Tap Directions *(Quick Win)*

Pure frontend improvement requiring no database or API changes.

- **Locate Me (`components/map/MapControls.vue`):**
  - Use browser `navigator.geolocation` to fly the map to the user's current position and show a live user dot.
  - Display approximate distance (e.g. `450 m away`) in the **Nearby** list in `components/map/MapPlacesDrawer.vue`.
- **One-Tap Directions (`components/map/SpotDetailCard.vue`):**
  - Add a **"Directions"** button linking to `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.

---

## 5. Quick Tips / Reactions

Lightweight social engagement on `PUBLIC` or shared places (previously deferred in [core-features.md](./core-features.md)).

- **Reactions / Check-ins:** Simple toggles like `"Great Coffee"`, `"Good for Work"`, or `"Been Here"` with aggregate counts.
- **Short Tips:** Optional 1-line visitor notes (e.g. *"Ask for the upstairs quiet room"*) with author + timestamp.

---

## 6. Admin Plans UI & Self-Serve Upgrade Flow

`Plan` (`free`, `pro`, `unlimited`, `priceCents`) and quota enforcement already exist in the backend, but management is currently API/seed-only.

- **Admin UI (`app/web/app/pages/admin/plans.vue`):**
  - Create/edit plans, adjust `maxPlaces` / `maxAttachmentsPerPlace`, and assign plans to users from `app/web/app/pages/admin/users.vue`.
- **User Upgrade Flow (`app/web/app/pages/profile.vue`):**
  - Show plan comparison and connect a payment provider (e.g. Stripe or local KHQR) when ready for paid tiers.
