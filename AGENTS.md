# AGENTS.md — Kafe Workspace Root

Coordination layer and single source of truth for all AI agents working across `kafe/`.

---

## 0. Workspace Map & Guides

| Directory | Stack | Guide / Entry |
| :--- | :--- | :--- |
| `api/` | NestJS 12 (`nodenext` ESM) + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL 16 | [api/src/main.ts](api/src/main.ts) |
| `web/` | Nuxt 4 + Vue 3.5 + MapLibre GL 6 + Tailwind v4 + DaisyUI v5 (`light`) | [web/app/pages/index.vue](web/app/pages/index.vue) |
| `vault/` | Obsidian Second Brain (architecture, domain model, `File-Map.md`, decisions) | [vault/00-Index.md](vault/00-Index.md) |

---

## 1. Mandatory Architectural Invariants

1. **API (`api/`)**:
   - **ESM (`nodenext`)**: Relative TS imports in `api/src/` MUST end in `.js`.
   - **Prisma 7**: Generated client lives in `api/src/generated/prisma/` via `@prisma/adapter-pg`; inject `PrismaService` from `api/src/prisma/`.
   - **Thin Controllers**: `Controller` (DTO validation) → `Service` (business logic + Prisma).
2. **Web (`web/`)**:
   - **MapLibre v6 Worker**: Always keep `setWorkerUrl(workerUrl)` with `?worker&url` in `web/app/components/map/MapView.vue`.
   - **Light Mode UI**: Keep `data-theme="light"` in `web/nuxt.config.ts` and `themes: light --default;` in `web/app/assets/css/main.css`.
   - **Reuse UI & Composables**: Reuse `<UiButton>` (`web/app/components/ui/Button.vue`) and `<FormInput>`, `<FormTextarea>`, `<FormSelect>`, `<FormCheckbox>`, `<FormToggle>`, `<FormField>` (`web/app/components/form/`) instead of raw HTML/DaisyUI inputs or buttons. Check `web/app/composables/` before creating new helpers.
3. **Ponytail Simplicity & Anti-Bloat**:
   - **Smallest complete change**: Check if it already exists in `api/` or `web/`, or in installed dependencies, before writing new abstractions.
   - **Zero unrequested dependencies**: NEVER run `pnpm add` / `npm install` without explicit user permission.
   - **YAGNI / Root-cause / Delete over add**: Fix shared logic once; remove dead code immediately.

---

## 2. Second Brain & Targeted Verification Gate

- **Second Brain**: Read `vault/00-Index.md` and `vault/File-Map.md` before scanning directories. Sync `vault/` notes only when adding or structurally changing Prisma models, API contracts, MapLibre layers, or architectural decisions (use `.agents/skills/second-brain-sync/SKILL.md`).
- **Targeted Verification** (run only checks matching touched files):

| Area Touched | Targeted Verification Command |
| :--- | :--- |
| **API (`api/`)** | `pnpm --dir api build && pnpm --dir api lint && pnpm --dir api test` |
| **Web (`web/`)** | `pnpm --dir web build` |
| **Second Brain (`vault/`)** | `python3 scripts/validate_vault.py` |
