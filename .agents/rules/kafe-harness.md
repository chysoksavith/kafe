---
trigger: always_on
---

# Kafe Workspace Rules

- **Second Brain First:** Check `vault/00-Index.md` before broad file searches. Update `vault/40-Decisions-Log.md` when making architectural or schema changes.
- **Token Economy:** Search with `rg -n` first; read only needed line ranges.
- **ESM Imports in API:** Relative TS imports in `api/src/` must use `.js` extensions (`nodenext`).
- **MapLibre v6 Worker:** Always keep `setWorkerUrl(workerUrl)` with `?worker&url` in `web/app/components/map/MapView.vue`.
- **Light Mode UI:** Keep `web/` in light mode (`data-theme="light"`).
