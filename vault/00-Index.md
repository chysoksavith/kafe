---
type: index
last_verified: 2026-12-14
tags: [moc, index, kafe]
updated: 2026-12-14
---

# Kafe Second Brain (MOC)

> **Token-Saver Rule:** Read this index first instead of scanning the repo. Open only the linked note you need.

**Product:** **Kafe** — A full-screen light-mode map web app with public user login where users pin favorite places (cafés, food spots, and custom locations), organize collections, save favorites, and share pins with other users.

## Quick Map
- [[File-Map]] — Exact file paths for `app/api/` and `app/web/` (check before globbing)
- [[10-Architecture]] — Monorepo (`app/api/` + `app/web/`), ports, commands, tech stack
- [[20-Cafe-Domain-Model]] — Prisma models, API modules/endpoints, auth/RBAC, places, collections, attachments, and quotas
- [[30-MapLibre-Frontend]] — MapLibre v6 worker fix, free styles (Light/Street/Satellite), UI components, bilingual EN/Khmer i18n, admin pages
- [[40-Decisions-Log]] — Key architecture & UX decisions (do not re-litigate)
- [[50-Token-Budget-Playbook]] — How AI agents read/write code with minimal tokens
- [[60-Crumble-Reference]] — Crumble (`crumble.me`) product reference & Kafe adaptation
- [[70-Build-Roadmap]] — Build progress and remaining roadmap items

## Entry Points
- **Run both apps:** `pnpm dev` (from repo root)
- **API:** `app/api/src/main.ts` (`http://localhost:3001/api/v1`)
- **Frontend:** `app/web/app/pages/index.vue` (`http://localhost:3000`)
- **Database:** `app/api/prisma/schema.prisma` (PostgreSQL `kafe`)
