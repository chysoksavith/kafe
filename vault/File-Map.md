---
type: reference
last_verified: 2026-12-14
tags: [reference, file-map]
---

# File Map

Back to [[00-Index]]

Check this map before globbing `app/api/` or `app/web/`.

## API (`app/api/`)
| Purpose | Path |
| :--- | :--- |
| App entry & root module | `app/api/src/main.ts`, `app/api/src/app.module.ts`, `app/api/src/app.controller.ts`, `app/api/src/app.service.ts` |
| Prisma schema & service | `app/api/prisma/schema.prisma`, `app/api/src/prisma/prisma.service.ts`, `app/api/src/prisma/prisma.module.ts` |
| Auth & RBAC guards/decorators | `app/api/src/common/guards/jwt-auth.guard.ts`, `app/api/src/common/guards/optional-jwt-auth.guard.ts`, `app/api/src/common/guards/permissions.guard.ts`, `app/api/src/common/guards/rate-limit.guard.ts`, `app/api/src/common/decorators/current-user.decorator.ts`, `app/api/src/common/decorators/require-permissions.decorator.ts` |
| Common filters, DTOs & utils | `app/api/src/common/filters/http-exception.filter.ts`, `app/api/src/common/dto/pagination-query.dto.ts`, `app/api/src/common/utils/api-response.ts`, `app/api/src/common/debug/query-profiler.ts` |
| Auth module | `app/api/src/modules/auth/auth.controller.ts`, `app/api/src/modules/auth/auth.service.ts`, `app/api/src/modules/auth/auth.module.ts` |
| Users & plans module | `app/api/src/modules/users/users.controller.ts`, `app/api/src/modules/users/users.service.ts`, `app/api/src/modules/users/users.module.ts`, `app/api/src/modules/plans/plans.controller.ts`, `app/api/src/modules/plans/plans.service.ts`, `app/api/src/modules/plans/plans.module.ts` |
| Roles & permissions module | `app/api/src/modules/roles/roles.controller.ts`, `app/api/src/modules/roles/permissions.controller.ts`, `app/api/src/modules/roles/roles.service.ts`, `app/api/src/modules/roles/roles.module.ts` |
| Categories module | `app/api/src/modules/categories/categories.controller.ts`, `app/api/src/modules/categories/categories.service.ts`, `app/api/src/modules/categories/categories.module.ts` |
| Places module & policy | `app/api/src/modules/places/places.controller.ts`, `app/api/src/modules/places/places.service.ts`, `app/api/src/modules/places/place.policy.ts`, `app/api/src/modules/places/place-tags.ts`, `app/api/src/modules/places/places.module.ts` |
| Collections module | `app/api/src/modules/collections/collections.controller.ts`, `app/api/src/modules/collections/collections.service.ts`, `app/api/src/modules/collections/collections.module.ts` |
| Attachments & storage | `app/api/src/modules/attachments/attachments.controller.ts`, `app/api/src/modules/attachments/attachments.service.ts`, `app/api/src/modules/attachments/magic-bytes.ts`, `app/api/src/modules/storage/local-storage.service.ts`, `app/api/src/modules/storage/storage.module.ts` |
| Pluggable cache | `app/api/src/modules/cache/cache.interface.ts`, `app/api/src/modules/cache/in-memory-cache.service.ts`, `app/api/src/modules/cache/cache.module.ts` |
| App settings | `app/api/src/modules/settings/settings.controller.ts`, `app/api/src/modules/settings/settings.service.ts`, `app/api/src/modules/settings/settings.module.ts` |
| Search history module | `app/api/src/modules/search-history/search-history.controller.ts`, `app/api/src/modules/search-history/search-history.service.ts`, `app/api/src/modules/search-history/search-history.module.ts` |
| Activity & error logs | `app/api/src/modules/activity-logs/activity-logs.controller.ts`, `app/api/src/modules/activity-logs/activity-logs.service.ts`, `app/api/src/modules/error-logs/error-logs.controller.ts`, `app/api/src/modules/error-logs/error-logs.service.ts`, `app/api/src/modules/error-logs/telegram.service.ts` |
| Health endpoint | `app/api/src/modules/health/health.controller.ts`, `app/api/src/modules/health/health.module.ts` |
| Postman collection | `app/api/postman/kafe.postman_collection.json` |

## Web (`app/web/`)
| Purpose | Path |
| :--- | :--- |
| Root app, config & CSS | `app/web/app/app.vue`, `app/web/nuxt.config.ts`, `app/web/app/assets/css/main.css` |
| Layouts & middleware | `app/web/app/layouts/default.vue`, `app/web/app/layouts/admin.vue`, `app/web/app/middleware/admin.ts`, `app/web/app/plugins/error-logger.client.ts` |
| Public pages | `app/web/app/pages/index.vue`, `app/web/app/pages/login.vue`, `app/web/app/pages/register.vue`, `app/web/app/pages/profile.vue` |
| Admin pages | `app/web/app/pages/admin/index.vue`, `app/web/app/pages/admin/users.vue`, `app/web/app/pages/admin/plans.vue`, `app/web/app/pages/admin/roles.vue`, `app/web/app/pages/admin/categories.vue`, `app/web/app/pages/admin/activity-logs.vue`, `app/web/app/pages/admin/error-logs.vue` |
| MapLibre canvas & sprites | `app/web/app/components/map/MapView.vue`, `app/web/app/utils/mapPinSprites.ts` |
| Map UI & modals | `app/web/app/components/map/MapControls.vue`, `app/web/app/components/map/MapLayerSwitcher.vue`, `app/web/app/components/map/MapCategoryBar.vue`, `app/web/app/components/map/MapPlacesDrawer.vue`, `app/web/app/components/map/MapSidebarRail.vue`, `app/web/app/components/map/SpotDetailCard.vue`, `app/web/app/components/map/PlaceFormModal.vue` |
| Auth & admin components | `app/web/app/components/auth/AuthCard.vue`, `app/web/app/components/auth/UserMenu.vue`, `app/web/app/components/admin/Sidebar.vue` |
| Reusable UI components | `app/web/app/components/ui/Button.vue`, `app/web/app/components/ui/Chart.vue`, `app/web/app/components/ui/DataTable.vue`, `app/web/app/components/ui/StatCard.vue`, `app/web/app/components/ui/ToastContainer.vue`, `app/web/app/components/ui/LanguageSwitcher.vue`, `app/web/app/components/ui/QueryDebugBar.vue`, `app/web/app/components/ui/SidebarTooltip.vue` |
| Reusable form primitives | `app/web/app/components/form/Field.vue`, `app/web/app/components/form/Input.vue`, `app/web/app/components/form/Textarea.vue`, `app/web/app/components/form/Select.vue`, `app/web/app/components/form/Checkbox.vue`, `app/web/app/components/form/Toggle.vue` |
| Composables | `app/web/app/composables/useApi.ts`, `app/web/app/composables/useAuth.ts`, `app/web/app/composables/useI18n.ts`, `app/web/app/composables/usePlaces.ts`, `app/web/app/composables/useSavedPlaces.ts`, `app/web/app/composables/usePlaceShare.ts`, `app/web/app/composables/useCollections.ts`, `app/web/app/composables/useCategories.ts`, `app/web/app/composables/useAttachments.ts`, `app/web/app/composables/useSearchHistory.ts`, `app/web/app/composables/useUsage.ts`, `app/web/app/composables/useSettings.ts`, `app/web/app/composables/useToast.ts`, `app/web/app/composables/useQueryDebug.ts`, `app/web/app/composables/useSidebarTooltip.ts` |
| Locales, constants & types | `app/web/app/locales/en.ts`, `app/web/app/locales/km.ts`, `app/web/app/constants/mapStyles.ts`, `app/web/app/constants/placeTags.ts`, `app/web/app/types/map.ts`, `app/web/app/types/auth.ts` |
