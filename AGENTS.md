# AGENTS.md — Kafe Workspace Root

Coordination layer and single source of truth for all AI agents working across `kafe/`.

**Product Scope:** Public-login map web app where users pin favorite places (cafés, food spots, and custom locations), save favorites to their personal list, and share pins with other users.

---

## 0. Workspace Map & Guides

| Directory | Stack | Guide / Entry |
| :--- | :--- | :--- |
| `app/api/` | NestJS 12 (`nodenext` ESM) + Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL 16 | [app/api/src/main.ts](app/api/src/main.ts) |
| `app/web/` | Nuxt 4 + Vue 3.5 + MapLibre GL 6 + Tailwind v4 + DaisyUI v5 (`light`) | [app/web/app/pages/index.vue](app/web/app/pages/index.vue) |
| `vault/` | Obsidian Second Brain (architecture, domain model, `File-Map.md`, decisions) | [vault/00-Index.md](vault/00-Index.md) |

---

## 1. Mandatory Architectural Invariants

1. **API (`app/api/`)**:
   - **ESM (`nodenext`)**: Relative TS imports in `app/api/src/` MUST end in `.js`.
   - **Prisma 7**: Generated client lives in `app/api/src/generated/prisma/` via `@prisma/adapter-pg`; inject `PrismaService` from `app/api/src/prisma/`.
   - **Thin Controllers**: `Controller` (DTO validation) → `Service` (business logic + Prisma).
   - **Public User Auth vs Admin RBAC**: Public user-facing endpoints (e.g. creating/managing their own places, saves, shares, attachments, profile) require **JWT authentication (`JwtAuthGuard`) + ownership/policy checks only**—do NOT require RBAC `@RequirePermissions(...)` or role checks. Reserve `PermissionsGuard` / `@RequirePermissions(...)` strictly for **admin/moderator** endpoints.
2. **Web (`app/web/`)**:
   - **MapLibre v6 Worker**: Always keep `setWorkerUrl(workerUrl)` with `?worker&url` in `app/web/app/components/map/MapView.vue`.
   - **Light Mode UI**: Keep `data-theme="light"` in `app/web/nuxt.config.ts` and `themes: light --default;` in `app/web/app/assets/css/main.css`.
   - **Reuse UI & Composables**: Reuse `<UiButton>` (`app/web/app/components/ui/Button.vue`) and `<FormInput>`, `<FormTextarea>`, `<FormSelect>`, `<FormCheckbox>`, `<FormToggle>`, `<FormField>` (`app/web/app/components/form/`) instead of raw HTML/DaisyUI inputs or buttons. Check `app/web/app/composables/` before creating new helpers.
   - **Bilingual UI (EN / Khmer) & Translation Reuse**: Use `useI18n()` (`t(...)`) for all UI text in `app/web/`—never hardcode visible labels. Reuse existing keys in `app/web/app/locales/en.ts` and `app/web/app/locales/km.ts` (e.g. `common.*`) when a label already exists; only add new keys to both files when needed. Keep `Kantumruy Pro` for Khmer (`html[lang="km"]`).
3. **Ponytail Simplicity & Anti-Bloat**:
   - **Smallest complete change**: Check if it already exists in `app/api/` or `app/web/`, or in installed dependencies, before writing new abstractions.
   - **Zero unrequested dependencies**: NEVER run `pnpm add` / `npm install` without explicit user permission.
   - **YAGNI / Root-cause / Delete over add**: Fix shared logic once; remove dead code immediately.
   - **Clean Function Comments**: Add a brief, one-line comment on functions/methods explaining what they do; keep comments clean and avoid over-explaining obvious lines.

---

## 2. Second Brain & Targeted Verification Gate

- **Second Brain**: Read `vault/00-Index.md` and `vault/File-Map.md` before scanning directories. Sync `vault/` notes only when adding or structurally changing Prisma models, API contracts, MapLibre layers, or architectural decisions (use `.agents/skills/second-brain-sync/SKILL.md`).
- **Postman Collection Sync**: Whenever adding, renaming, or changing an API endpoint or request DTO in `app/api/src/modules/`, update `app/api/postman/kafe.postman_collection.json` and run `pnpm --dir app/api postman:sync` (or `-- --validate` if `POSTMAN_API_KEY` is not set).
- **Targeted Verification** (run only checks matching touched files):

| Area Touched | Targeted Verification Command |
| :--- | :--- |
| **API (`app/api/`)** | `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test` |
| **Web (`app/web/`)** | `pnpm --dir app/web build` |
| **Second Brain (`vault/`)** | `python3 scripts/validate_vault.py` |
