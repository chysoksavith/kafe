---
type: index
last_verified: 2026-12-11
tags: [moc, index, kafe]
updated: 2026-12-11
---

# Kafe Second Brain (MOC)

> **Token-Saver Rule:** Read this index first instead of scanning the repo. Open only the linked note you need.

**Product:** **Kafe** — A full-screen light-mode map web app with public user login where users pin favorite places (cafés, food spots, and custom locations), save favorites, and share pins with other users.

## Quick Map
- [[File-Map]] — Exact file paths for `app/api/` and `app/web/` (check before globbing)
- [[10-Architecture]] — Monorepo (`app/api/` + `app/web/`), ports, commands, tech stack
- [[20-Cafe-Domain-Model]] — Public user auth, place-pin model (cafés, food, favorite spots), saving, sharing, and planned Prisma/API contract
- [[30-MapLibre-Frontend]] — MapLibre v6 worker fix, free styles (Light/Streets/Bright/Satellite), UI components
- [[40-Decisions-Log]] — Key architecture & UX decisions (do not re-litigate)
- [[50-Token-Budget-Playbook]] — How AI agents read/write code with minimal tokens

## Entry Points
- **Run both apps:** `pnpm dev` (from repo root)
- **API:** `app/api/src/main.ts` (`http://localhost:3001`)
- **Frontend:** `app/web/app/pages/index.vue` (`http://localhost:3000`)
- **Database:** `app/api/prisma/schema.prisma` (PostgreSQL `kafe`)
