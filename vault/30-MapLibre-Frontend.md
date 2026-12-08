---
type: architecture
last_verified: 2026-12-08
tags: [frontend, maplibre, ux]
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

## Free Map Layers (`web/app/constants/mapStyles.ts`)
- `positron` — Light minimal (`https://tiles.openfreemap.org/styles/positron`)
- `liberty` — Streets & POIs (`https://tiles.openfreemap.org/styles/liberty`)
- `bright` — High-contrast vector (`https://tiles.openfreemap.org/styles/bright`)
- `satellite` — ESRI World Imagery raster tiles (`server.arcgisonline.com/.../World_Imagery`)

## Component Structure
- `web/app/components/map/MapView.vue` — MapLibre instance, custom markers, drop-pin cursor, exposed camera methods
- `web/app/components/map/MapControls.vue` — Redesigned Zoom In/Out, Compass, Home, Locate Me, Zoom pill
- `web/app/components/map/MapLayerSwitcher.vue` — Bottom-left style picker
- `web/app/components/map/SpotDetailCard.vue` — Floating pin detail card
- `web/app/components/ui/Button.vue` — Reusable DaisyUI v5 button (`<UiButton>`)
- `web/app/components/form/` — Reusable DaisyUI v5 form primitives (`<FormField>`, `<FormInput>`, `<FormTextarea>`, `<FormSelect>`, `<FormCheckbox>`, `<FormToggle>`)
