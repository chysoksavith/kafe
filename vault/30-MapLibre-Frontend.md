---
type: architecture
last_verified: 2026-12-14
tags: [frontend, maplibre, ux, i18n]
---

# 30 — MapLibre & Frontend UI

Back to [[00-Index]]

## Critical MapLibre v6 + Vite/Nuxt Rule
Never import `maplibre-gl` default export or omit the worker URL. Always use:
```ts
import { Map, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
setWorkerUrl(workerUrl)
```
Wrap `<MapView>` in `<ClientOnly>` on pages.

## Free Map Layers (`app/web/app/constants/mapStyles.ts`)
- `positron` — Light (`https://tiles.openfreemap.org/styles/positron`, `/images/layers/light.jpeg`)
- `liberty` — Street (`https://tiles.openfreemap.org/styles/liberty`, `/images/layers/Street.jpeg`)
- `satellite` — Satellite ESRI World Imagery (`server.arcgisonline.com/.../World_Imagery`, `/images/layers/Satellite.jpeg`)

## Component & Page Structure (`app/web/app/`)
- **Map Components (`components/map/`):**
  - `MapView.vue` — MapLibre instance, custom pin sprites (`utils/mapPinSprites.ts`), drop-pin cursor, exposed camera methods.
  - `MapControls.vue` — Zoom In/Out, Compass, Home, Locate Me, Zoom pill.
  - `MapLayerSwitcher.vue` — Bottom-left style picker (Light / Street / Satellite).
  - `MapCategoryBar.vue` — Dynamic category filter pills.
  - `MapPlacesDrawer.vue` — Collapsible places/collections list drawer.
  - `MapSidebarRail.vue` — Left navigation/filter rail.
  - `SpotDetailCard.vue` — Floating pin detail card (gallery, save, share, edit/delete, collections).
  - `PlaceFormModal.vue` — Modal for creating/editing pins, vibe tags (`constants/placeTags.ts`), and photo uploads.
- **Reusable UI & Form Primitives:**
  - `components/ui/Button.vue` (`<UiButton>`), `DataTable.vue`, `StatCard.vue`, `ToastContainer.vue`, `LanguageSwitcher.vue`, `QueryDebugBar.vue`, `SidebarTooltip.vue`.
  - `components/form/` — `<FormField>`, `<FormInput>`, `<FormTextarea>`, `<FormSelect>`, `<FormCheckbox>`, `<FormToggle>`.
- **Auth, Profile & Admin:**
  - `pages/login.vue`, `pages/register.vue`, `pages/profile.vue` with `components/auth/AuthCard.vue` and `UserMenu.vue`.
  - `pages/admin/` (`index.vue`, `users.vue`, `roles.vue`, `categories.vue`, `activity-logs.vue`, `error-logs.vue`) using `layouts/admin.vue`, `middleware/admin.ts`, and `components/admin/Sidebar.vue`.
- **Bilingual i18n (`locales/en.ts`, `locales/km.ts`):** Managed via `composables/useI18n.ts` (`t(...)`), applying `Kantumruy Pro` for Khmer (`html[lang="km"]`).
