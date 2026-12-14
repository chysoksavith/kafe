---
type: decision
last_verified: 2026-12-14
tags: [decisions, adr]
---

# 40 — Decisions Log

Back to [[00-Index]]

- **2026-12-14 — Dynamic Categories, Collections & Search History:** Replaced hardcoded categories with PostgreSQL `Category` (bilingual `nameEn`/`nameKm`, icon, color, sortOrder), plus user `Collection`/`CollectionPlace` lists and `SearchHistory`.
- **2026-12-14 — Local Image Storage + Sharp WebP Pipeline & Plan Quotas:** Uploaded images go through magic-byte validation, `sharp` WebP conversion + EXIF stripping, and `LocalStorageService`, gated by `Plan` (`free`, `pro`, `unlimited`) and per-user overrides.
- **2026-12-14 — Bilingual EN / Khmer UI (`useI18n`):** All visible labels use `useI18n()` with `app/web/app/locales/en.ts` and `app/web/app/locales/km.ts`, using `Plus Jakarta Sans` + `Kantumruy Pro` for Khmer (`html[lang="km"]`).
- **2026-12-14 — Activity & Error Logging:** Added `ActivityLog` and `ErrorLog` (API + Web client reporting + optional Telegram alerts) with admin management pages.
- **2026-12-11 — Public User Auth + Multi-Category Place Pinning & Sharing:** Kafe is a public-login map app where users can pin any favorite place (cafés, food, custom spots), save pins to their personal list, and share pins with other users.
- **2026-12-08 — Prisma 7 over TypeORM:** Migrated `app/api/` to Prisma 7 + `@prisma/adapter-pg` for typed queries and cleaner schema migrations.
- **2026-12-08 — Tailwind v4 + DaisyUI v5 + Font Awesome:** Configured in `app/web/app/assets/css/main.css` and `app/web/nuxt.config.ts` (with `Plus Jakarta Sans` + `Kantumruy Pro`).
- **2026-12-08 — Light Mode Full-Screen Map:** Forced `data-theme="light"` so map controls, floating glass header, and Positron tiles stay cohesive.
- **2026-12-08 — Free Tile Providers:** Used OpenFreeMap (vector) + ESRI World Imagery (satellite) so no paid map API keys are required.
- **2026-12-08 — Obsidian Second Brain + `.agents/` Harness:** Added `vault/` + progressive-disclosure skills to keep AI context lean and consistent.
