---
type: architecture
last_verified: 2026-12-08
tags: [architecture, stack]
---

# 10 — Architecture

Back to [[00-Index]]

## Monorepo Layout
- `app/api/` — **NestJS 12** (`"type": "module"`, `nodenext`), **Prisma 7** (`@prisma/adapter-pg`), **PostgreSQL 16** (`localhost:5432/kafe`), Vitest, oxlint.
- `app/web/` — **Nuxt 4**, **Vue 3.5**, **MapLibre GL 6**, **Tailwind CSS v4** (`@tailwindcss/vite`), **DaisyUI v5** (`light --default`), **Font Awesome 7**, **Inter** Google Font.
- `vault/` — Obsidian Second Brain for product, architecture, and decisions.
- `.agents/` — Workspace rules and on-demand skills.

## Commands
| Purpose | Command |
| :--- | :--- |
| Run API + Web | `pnpm dev` |
| API build / lint / test | `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test` |
| API e2e test | `pnpm --dir app/api test:e2e` |
| Web production build | `pnpm --dir app/web build` |
| Prisma generate | `cd api && pnpm exec prisma generate` |

## Key Conventions
- `app/api/` uses ESM (`nodenext`): relative TS imports must end in `.js`.
- `app/web/` forces light mode via `data-theme="light"` in `app/web/nuxt.config.ts` and `themes: light --default;` in `app/web/app/assets/css/main.css`.
