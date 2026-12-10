---
name: maplibre-layer
description: >-
  Runbook for MapLibre GL v6 in Nuxt 4: worker registration, free tile styles
  (OpenFreeMap, ESRI Satellite), custom HTML markers, and light-mode controls.
---

# MapLibre v6 Layer & Marker Runbook

1. **Worker Rule (Mandatory):**
   - Always import named exports + `?worker&url`:
     `import { Map, Marker, setWorkerUrl } from 'maplibre-gl'`
     `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'`
     `setWorkerUrl(workerUrl)`
2. **SSR Safety:** Wrap `<MapView>` in `<ClientOnly>` inside Nuxt pages.
3. **Adding Free Layers:** Add entries to `MAP_STYLE_OPTIONS` in `app/web/app/constants/mapStyles.ts` (vector style URL or raster `StyleSpecification`).
4. **Controls & Markers:** Keep custom controls in `app/web/app/components/map/MapControls.vue` and pin cards in `SpotDetailCard.vue`.
5. **Verify:** Run `pnpm --dir app/web build` and ensure client bundle builds cleanly.
