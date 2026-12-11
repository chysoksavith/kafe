# Backend Users & Roles

Snapshot of all users, roles, and permissions in the Kafe backend database (`app/api/prisma/seed.ts` + PostgreSQL).

---

## Users

| ID | Name | Email | Role | Active | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `cmxhlg1oy000a9juv4n3mcnds` | Kafe Admin | `admin@kafe.local` | `admin` (`Administrator`) | `true` | Seeded (`Admin123!`) |
| `cmxj1c335000b5auvdrpoz2el` | Super Admin | `superadmin@kafe.local` | `super-admin` (`Super Administrator`) | `true` | Seeded (`SuperAdmin123!`) |
| `cmxj00qqv0000ibuvj6pt209g` | Alice | `alice@example.com` | `user` (`Public User`) | `true` | Registered (`POST /auth/register`) |
| `cmxj0c3ge0000nzuvjr9monqb` | Alice | `alicek@example.com` | `user` (`Public User`) | `true` | Registered (`POST /auth/register`) |

---

## Roles & Seeded Permissions

| Role Key | Label | System | Default | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| `super-admin` | Super Administrator | `true` | `false` | All permissions (`cafe:read`, `cafe:create`, `cafe:update`, `cafe:delete`, `user:read`, `user:manage`, `role:read`, `role:manage`) + full guard bypass |
| `admin` | Administrator | `true` | `false` | `cafe:read`, `cafe:create`, `cafe:update`, `cafe:delete`, `user:read`, `user:manage`, `role:read`, `role:manage` |
| `user` | Public User | `true` | `true` | `cafe:read`, `cafe:create` |

---

## How `super-admin` Access Works

1. **API (`PermissionsGuard` in `app/api/src/common/guards/permissions.guard.ts`):**
   - Any authenticated user with `role.name === 'super-admin'` passes all `@RequirePermissions(...)` checks automatically.
2. **API Self-Demotion Protection (`UsersService` in `app/api/src/modules/users/users.service.ts`):**
   - Prevents the last active `super-admin` (or `admin`) from demoting themselves.
3. **Web (`useAuth` in `app/web/app/composables/useAuth.ts` & `admin` middleware):**
   - `hasPermission(key)` always returns `true` for `role.name === 'super-admin'`, granting access to `/admin/roles` and `/admin/users`.
4. **Re-seeding:**
   ```bash
   pnpm --dir app/api db:seed
   ```
