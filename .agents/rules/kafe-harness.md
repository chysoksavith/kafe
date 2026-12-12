---
trigger: always_on
---

# Kafe Workspace Rules

- **Second Brain First:** Check `vault/00-Index.md` before broad file searches. Update `vault/40-Decisions-Log.md` when making architectural or schema changes.
- **Token Economy:** Search with `rg -n` first; read only needed line ranges.
- **ESM Imports in API:** Relative TS imports in `app/api/src/` must use `.js` extensions (`nodenext`).
- **Public User Auth vs Admin RBAC:** Public user-facing endpoints (places, saves, shares, attachments, profile) require **JWT auth (`JwtAuthGuard`) + ownership/policy checks only**—never gate them with `@RequirePermissions(...)` or role checks. Reserve RBAC permissions strictly for admin/moderator actions.
- **MapLibre v6 Worker:** Always keep `setWorkerUrl(workerUrl)` with `?worker&url` in `app/web/app/components/map/MapView.vue`.
- **Light Mode UI:** Keep `app/web/` in light mode (`data-theme="light"`).
- **Bilingual UI (EN / Khmer):** All visible UI labels in `app/web/` must use `useI18n()` (`t(...)`) with keys in both `app/web/app/locales/en.ts` and `app/web/app/locales/km.ts` (`Kantumruy Pro` font for Khmer). Reuse existing translation keys when the same label already exists instead of duplicating keys.
- **Clean Function Comments:** Add a brief, one-line comment on functions/methods explaining their purpose; keep comments clean and avoid over-detailing obvious code.
- **Postman Collection Sync:** Whenever an API endpoint, route, or request DTO changes in `app/api/src/modules/`, update `app/api/postman/kafe.postman_collection.json` and run `pnpm --dir app/api postman:sync` (or `pnpm --dir app/api postman:sync -- --validate` if `POSTMAN_API_KEY` is not set).
