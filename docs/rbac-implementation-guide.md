# Dynamic RBAC Implementation Guide (Complete Flow)

End-to-end, step-by-step guide to implement **Setup → User Registration & Login → Dynamic Roles & Permissions → Admin Control → Frontend UI** in Kafe (`app/api/` NestJS 12 + Prisma 7 + PostgreSQL, and `app/web/` Nuxt 4).

> **Kafe Rules:**
> - Relative TypeScript imports in `app/api/src/` **must** end with `.js` (`nodenext` ESM).
> - Keep controllers thin (validation + routing) and put business logic + Prisma in services.
> - In `app/web/`, reuse `<UiButton>` and `<Form*>` components.

---

## Step 1: Setup (Packages, Env, Database Schema)

### 1.1 Install Backend Packages
```bash
pnpm --dir app/api add @nestjs/jwt argon2 class-validator class-transformer
```

### 1.2 Add JWT Environment Variables (`app/api/.env`)
```env
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN="7d"
```

### 1.3 Define RBAC Tables (`app/api/prisma/schema.prisma`)
```prisma
model User {
  id           String    @id @default(cuid())
  email        String    @unique
  passwordHash String
  name         String
  isActive     Boolean   @default(true)
  avatarUrl    String?
  lastLoginAt  DateTime?
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  roleId String
  role   Role   @relation(fields: [roleId], references: [id])

  @@index([roleId])
}

model Role {
  id          String   @id @default(cuid())
  name        String   @unique // Machine key: "user", "admin", "moderator"
  label       String           // UI display name: "Public User", "Administrator"
  description String?
  isSystem    Boolean  @default(false) // true = cannot be deleted
  isDefault   Boolean  @default(false) // true = auto-assigned on public register
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users       User[]
  permissions RolePermission[]
}

model Permission {
  id          String   @id @default(cuid())
  key         String   @unique // e.g. "cafe:create", "user:manage"
  group       String           // e.g. "cafes", "users", "roles"
  description String?
  createdAt   DateTime @default(now())

  roles RolePermission[]
}

model RolePermission {
  roleId       String
  permissionId String

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
}
```

### 1.4 Run Migration & Generate Client
```bash
pnpm --dir app/api exec prisma migrate dev --name init_rbac
pnpm --dir app/api exec prisma generate
```

---

## Step 2: Seed Default Roles, Permissions & First Admin (`app/api/prisma/seed.ts`)

Before any user can register, the database needs:
1. **Permissions** (all action keys your API supports).
2. **`user` role** (`isSystem: true`, `isDefault: true`) with basic public permissions (`cafe:read`, `cafe:create`).
3. **`admin` role** (`isSystem: true`, `isDefault: false`) with **all** permissions.
4. **Initial Admin User** assigned to the `admin` role.

```ts
// Permission keys to seed
const PERMISSIONS = [
  { key: 'cafe:read', group: 'cafes', description: 'View cafes' },
  { key: 'cafe:create', group: 'cafes', description: 'Pin a new cafe' },
  { key: 'cafe:update', group: 'cafes', description: 'Edit any cafe' },
  { key: 'cafe:delete', group: 'cafes', description: 'Delete any cafe' },
  { key: 'user:read', group: 'users', description: 'View user list' },
  { key: 'user:manage', group: 'users', description: 'Ban users or change roles' },
  { key: 'role:read', group: 'roles', description: 'View roles & permissions' },
  { key: 'role:manage', group: 'roles', description: 'Create/edit/delete roles' },
];
```

Run seed:
```bash
pnpm --dir app/api exec prisma db seed
```

---

## Step 3: Create Public User Flow (`app/api/src/modules/auth/`)

Files to create:
- `auth.module.ts` (imports `PrismaModule`, `JwtModule.registerAsync(...)`)
- `auth.controller.ts`
- `auth.service.ts`
- `dto/register.dto.ts` (`name`, `email`, `password`)
- `dto/login.dto.ts` (`email`, `password`)

### 3.1 Register (`POST /auth/register`)
1. Normalize `email = dto.email.trim().toLowerCase()`.
2. Check if `User` exists with `email` → if yes, throw `ConflictException`.
3. Find default `Role` where `isDefault: true` (never accept `roleId` from request body).
4. Hash password: `await argon2.hash(dto.password)`.
5. Create `User` with `roleId: defaultRole.id`.
6. Sign JWT `{ sub: user.id, email: user.email }` and return `{ accessToken, user }` (without `passwordHash`).

### 3.2 Login (`POST /auth/login`)
1. Normalize `email` and query `User` with `role` and `role.permissions.permission`.
2. Verify password: `await argon2.verify(user.passwordHash, dto.password)`.
3. Check `user.isActive` → if `false`, throw `ForbiddenException('Account is disabled')`.
4. Update `lastLoginAt = new Date()`.
5. Sign JWT `{ sub: user.id, email: user.email }`.
6. Return `{ accessToken, user: { id, email, name, role, permissions } }`.

### 3.3 Current User (`GET /auth/me`)
- Protected by `JwtAuthGuard`.
- Returns `{ id, email, name, isActive, role: { id, name, label }, permissions: string[] }`.

---

## Step 4: Protect Routes with RBAC Guards (`app/api/src/common/`)

Create three building blocks:

1. **`JwtAuthGuard`** (`app/api/src/common/guards/jwt-auth.guard.ts`)
   - Reads `Authorization: Bearer <token>`.
   - Verifies token via `JwtService.verifyAsync(token)`.
   - Queries `User` from Prisma (including `role` + `permissions`) so role changes or bans apply immediately.
   - Rejects if user not found or `isActive === false`.
   - Attaches `request.user = { id, email, name, role, permissions: string[] }`.

2. **`@RequirePermissions(...keys: string[])`** (`app/api/src/common/decorators/require-permissions.decorator.ts`)
   - Stores required permission keys via `SetMetadata('permissions', keys)`.

3. **`PermissionsGuard`** (`app/api/src/common/guards/permissions.guard.ts`)
   - Reads required keys using `Reflector`.
   - Checks that `request.user.permissions` contains every required key → otherwise throws `403 ForbiddenException`.

Apply to any route:
```ts
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('cafe:delete')
@Delete(':id')
remove(@Param('id') id: string) {
  return this.cafesService.remove(id);
}
```

---

## Step 5: Admin Dashboard API (`app/api/src/modules/roles/` & `users/`)

Protect all admin endpoints with `@UseGuards(JwtAuthGuard, PermissionsGuard)`.

### 5.1 Roles & Permissions (`roles/`)
| Method & Path | Permission | Behavior |
| :--- | :--- | :--- |
| `GET /permissions` | `role:read` | Return all permissions grouped by `group` for Admin UI checkboxes. |
| `GET /roles` | `role:read` | Return all roles with their `permissions` and `_count.users`. |
| `POST /roles` | `role:manage` | Create a new role (`name`, `label`, `description`, `permissionIds[]`). |
| `PATCH /roles/:id` | `role:manage` | Update `label`/`description` and replace `RolePermission` rows in a Prisma transaction. If `isDefault: true`, unset `isDefault` on other roles. |
| `DELETE /roles/:id` | `role:manage` | Reject if `isSystem === true` or `_count.users > 0`. |

### 5.2 User Management (`users/`)
| Method & Path | Permission | Behavior |
| :--- | :--- | :--- |
| `GET /users` | `user:read` | Paginated list (`search` by email/name) + `role`. Never select `passwordHash`. |
| `PATCH /users/:id/role` | `user:manage` | Change user's `roleId`. Block demoting yourself if you are the last active admin. |
| `PATCH /users/:id/status` | `user:manage` | Toggle `isActive` (ban/unban). Block disabling your own account. |

---

## Step 6: Connect Nuxt 4 Frontend (`app/web/`)

1. **`useAuth()` Composable (`app/web/app/composables/useAuth.ts`)**
   - Store token in `useCookie('kafe_token')` and user in `useState('auth_user')`.
   - Expose `login()`, `register()`, `logout()`, `fetchMe()`, and `hasPermission(key: string)`.
   - Update `app/web/app/composables/useApi.ts` to send `Authorization: Bearer <token>` automatically.

2. **Public Auth Pages**
   - `app/web/app/pages/login.vue` (using `<FormInput>`, `<UiButton>`)
   - `app/web/app/pages/register.vue` (using `<FormInput>`, `<UiButton>`)

3. **Admin Route Guard (`app/web/app/middleware/admin.ts`)**
   - Redirect to `/login` if not logged in, or `/` if user lacks admin permissions (`user:read` / `role:read`).

4. **Admin Dashboard Pages (`app/web/app/pages/admin/`)**
   - `admin/roles.vue` — Create/edit roles and toggle grouped `<FormCheckbox>` permissions.
   - `admin/users.vue` — Search users, change role via `<FormSelect>`, ban/unban via `<FormToggle>`.

---

## Step 7: End-to-End Verification Flow

Run automated checks:
```bash
pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test
pnpm --dir app/web build
```

Then test the complete flow manually:
1. **Public Signup:** `POST /auth/register` → new user gets `role: "user"` automatically.
2. **Public Restriction:** Call `GET /users` with public user's token → returns `403 Forbidden`.
3. **Admin Login:** `POST /auth/login` with seeded admin → returns token with all permissions.
4. **Create Dynamic Role:** Admin calls `POST /roles` to create `"moderator"` with `["cafe:read", "cafe:delete"]`.
5. **Assign Role:** Admin calls `PATCH /users/:id/role` to assign `"moderator"` to the public user.
6. **Verify Dynamic Access:** Public user's token can now `DELETE /cafes/:id` (`200`), but `GET /users` still returns `403`.
7. **Ban User:** Admin calls `PATCH /users/:id/status` (`isActive: false`) → user's token is immediately rejected with `403`.
