---
type: architecture
last_verified: 2026-12-14
tags: [architecture, stack]
---

# 10 — Architecture

Back to [[00-Index]]

## Monorepo Layout
- `app/api/` — **NestJS 12** (`"type": "module"`, `nodenext`), **Prisma 7** (`@prisma/adapter-pg`), **PostgreSQL 16** (`localhost:5432/kafe`), `argon2` auth, `sharp` image processing, Vitest, oxlint.
- `app/web/` — **Nuxt 4**, **Vue 3.5**, **MapLibre GL 6**, **Tailwind CSS v4** (`@tailwindcss/vite`), **DaisyUI v5** (`light --default`), **Font Awesome 7**, **Plus Jakarta Sans** & **Kantumruy Pro** Google Fonts, bilingual **EN / Khmer (`km`)** i18n.
- `vault/` — Obsidian Second Brain for product, architecture, and decisions.
- `.agents/` — Workspace rules and on-demand skills.

## Commands
| Purpose | Command |
| :--- | :--- |
| Run API + Web | `pnpm dev` |
| API build / lint / test | `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test` |
| API e2e test | `pnpm --dir app/api test:e2e` |
| Postman sync / validate | `pnpm --dir app/api postman:sync -- --validate` |
| Web production build | `pnpm --dir app/web build` |
| Prisma generate | `cd app/api && pnpm exec prisma generate` |
| Vault health check | `python3 scripts/validate_vault.py` |

## Key Conventions
- `app/api/` uses ESM (`nodenext`): relative TS imports must end in `.js`.
- Public user-facing endpoints use `JwtAuthGuard` + ownership/policy checks; `PermissionsGuard` / `@RequirePermissions(...)` is reserved strictly for admin/moderator endpoints.
- `app/web/` forces light mode via `data-theme="light"` in `app/web/nuxt.config.ts` and `themes: light --default;` in `app/web/app/assets/css/main.css`.
- `app/web/` uses `useI18n()` (`t(...)`) with keys in `app/web/app/locales/en.ts` and `app/web/app/locales/km.ts` (`Kantumruy Pro` for `html[lang="km"]`).
