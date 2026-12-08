---
type: index
last_verified: 2026-12-08
tags: [moc, index, kafe]
updated: 2026-12-08
---

# Kafe Second Brain (MOC)

> **Token-Saver Rule:** Read this index first instead of scanning the repo. Open only the linked note you need.

**Product:** **Kafe** — A full-screen light-mode coffee map web app where users discover, filter, search, and pin the best coffee spots.

## Quick Map
- [[File-Map]] — Exact file paths for `api/` and `web/` (check before globbing)
- [[10-Architecture]] — Monorepo (`api/` + `web/`), ports, commands, tech stack
- [[20-Cafe-Domain-Model]] — Best-coffee pin model, filters, planned Prisma/API contract
- [[30-MapLibre-Frontend]] — MapLibre v6 worker fix, free styles (Light/Streets/Bright/Satellite), UI components
- [[40-Decisions-Log]] — Key architecture & UX decisions (do not re-litigate)
- [[50-Token-Budget-Playbook]] — How AI agents read/write code with minimal tokens

## Entry Points
- **Run both apps:** `pnpm dev` (from repo root)
- **API:** `api/src/main.ts` (`http://localhost:3001`)
- **Frontend:** `web/app/pages/index.vue` (`http://localhost:3000`)
- **Database:** `api/prisma/schema.prisma` (PostgreSQL `kafe`)
