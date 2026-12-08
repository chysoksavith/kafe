---
type: reference
last_verified: 2026-12-08
tags: [reference, file-map]
---

# File Map

Back to [[00-Index]]

Check this map before globbing `api/` or `web/`.

## API (`api/`)
| Purpose | Path |
| :--- | :--- |
| App entry | `api/src/main.ts` |
| Root module | `api/src/app.module.ts` |
| Health endpoint | `api/src/modules/health/health.controller.ts` |
| Prisma schema | `api/prisma/schema.prisma` |
| Prisma service & module | `api/src/prisma/prisma.service.ts`, `api/src/prisma/prisma.module.ts` |

## Web (`web/`)
| Purpose | Path |
| :--- | :--- |
| Root app & layout | `web/app/app.vue`, `web/app/layouts/default.vue` |
| Main map page | `web/app/pages/index.vue` |
| MapLibre canvas & worker | `web/app/components/map/MapView.vue` |
| Map UI controls | `web/app/components/map/MapControls.vue`, `web/app/components/map/MapLayerSwitcher.vue` |
| Spot detail card | `web/app/components/map/SpotDetailCard.vue` |
| Reusable UI button | `web/app/components/ui/Button.vue` |
| Reusable form primitives | `web/app/components/form/Field.vue`, `web/app/components/form/Input.vue`, `web/app/components/form/Textarea.vue`, `web/app/components/form/Select.vue`, `web/app/components/form/Checkbox.vue`, `web/app/components/form/Toggle.vue` |
| State & API composables | `web/app/composables/useMapSpots.ts`, `web/app/composables/useApi.ts` |
| Tile styles & types | `web/app/constants/mapStyles.ts`, `web/app/types/map.ts` |
| Tailwind v4 + DaisyUI v5 CSS | `web/app/assets/css/main.css` |
