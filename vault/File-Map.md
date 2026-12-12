---
type: reference
last_verified: 2026-12-12
tags: [reference, file-map]
---

# File Map

Back to [[00-Index]]

Check this map before globbing `app/api/` or `app/web/`.

## API (`app/api/`)
| Purpose | Path |
| :--- | :--- |
| App entry | `app/api/src/main.ts` |
| Root module | `app/api/src/app.module.ts` |
| Health endpoint | `app/api/src/modules/health/health.controller.ts` |
| Places module & policy | `app/api/src/modules/places/places.controller.ts`, `app/api/src/modules/places/places.service.ts`, `app/api/src/modules/places/place.policy.ts` |
| Prisma schema | `app/api/prisma/schema.prisma` |
| Prisma service & module | `app/api/src/prisma/prisma.service.ts`, `app/api/src/prisma/prisma.module.ts` |

## Web (`app/web/`)
| Purpose | Path |
| :--- | :--- |
| Root app & layout | `app/web/app/app.vue`, `app/web/app/layouts/default.vue` |
| Main map page | `app/web/app/pages/index.vue` |
| MapLibre canvas & worker | `app/web/app/components/map/MapView.vue` |
| Map UI controls | `app/web/app/components/map/MapControls.vue`, `app/web/app/components/map/MapLayerSwitcher.vue` |
| Spot detail card & form | `app/web/app/components/map/SpotDetailCard.vue`, `app/web/app/components/map/PlaceFormModal.vue` |
| Reusable UI button | `app/web/app/components/ui/Button.vue` |
| Reusable form primitives | `app/web/app/components/form/Field.vue`, `app/web/app/components/form/Input.vue`, `app/web/app/components/form/Textarea.vue`, `app/web/app/components/form/Select.vue`, `app/web/app/components/form/Checkbox.vue`, `app/web/app/components/form/Toggle.vue` |
| State & API composables | `app/web/app/composables/usePlaces.ts`, `app/web/app/composables/useSavedPlaces.ts`, `app/web/app/composables/usePlaceShare.ts`, `app/web/app/composables/useAttachments.ts`, `app/web/app/composables/useUsage.ts`, `app/web/app/composables/useApi.ts` |
| Tile styles & types | `app/web/app/constants/mapStyles.ts`, `app/web/app/types/map.ts` |
| Tailwind v4 + DaisyUI v5 CSS | `app/web/app/assets/css/main.css` |
