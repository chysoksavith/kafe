# Kafe — Core Features Engineering Specification

Complete technical specification for Kafe's core product loop: **Places & Map Pins**, **Image Attachments**, **Saved Spots**, **User Quotas / Plans**, and **Pin Sharing**.

---

## 0. Goals, Non-Goals & Delivery Order

### Goals
- Authenticated users can create places with map pins (`lat`, `lng`), upload photos, save spots, and share pins with other users or via link.
- Enforce per-user creation quotas (`Plan`) to support future paid tiers.
- Protect user privacy (strip EXIF GPS from photos, return `404` for unauthorized private pins, prevent email enumeration on share).

### Non-Goals (Deferred)
- **No payments / Stripe checkout yet** — `Plan` and `priceCents` prepare the schema; upgrades are manual/admin-driven for now.
- **No comments, ratings, or reviews** on places.
- **No PostGIS yet** — MVP uses bounding-box (`bbox`) queries; PostGIS `geography(Point, 4326)` can be added in a later phase.

### Full Product Flow (How Everything Connects)

```
User logs in
  └─► Views map (GET /places?bbox=...)
        ├─► Drops a pin & creates a Place (POST /places)
        │     ├─► Checks Plan quota (usedPlaces < maxPlaces)
        │     └─► Optionally uploads & attaches photos (POST /attachments → PlaceImage)
        ├─► Saves favorite spots (POST /places/:id/save → SavedPlace)
        └─► Shares a pin (copy /?spot=<id> or POST /places/:id/share → PlaceShare)
```

---

### Step-by-Step Build Roadmap (Start Here)

Build in this exact order so every step works end-to-end before moving to the next:

#### Step 1 — Places & Map Pins (Core MVP) *(Done)*
- [x] **DB:** Add `Place` + `PlaceVisibility` to `app/api/prisma/schema.prisma` (plus `lat`/`lng` `CHECK` constraints & `pg_trgm` index) and run migration.
- [x] **API:** Create `PlacePolicy` + `PlacesModule` (`GET /places` with `bbox`, `GET /places/:id`, `POST /places`, `PATCH /places/:id`, `DELETE /places/:id`).
- [x] **Web:** Rename `CafeSpot` → `Place`, create `usePlaces.ts` (debounced `bbox` fetch), wire Drop Pin / Add / Edit / Delete UI + EN/KM translations.
- [x] **Done when:** A logged-in user can drop a pin on the map, reload the page, and still see/edit/delete it; private pins return `404` to other users.

#### Step 2 — Personal Saved Spots
- [x] **DB:** Add `SavedPlace` join table and run migration.
- [x] **API:** Add `POST /places/:id/save` and `DELETE /places/:id/save`, and compute `saved` in `GET /places`.
- [x] **Web:** Create `useSavedPlaces.ts` (optimistic toggle with rollback) and wire the Save button & Saved filter.
- [x] **Done when:** Clicking Save persists across reloads and updates the Saved filter/count.

#### Step 3 — User Quotas & Pricing Plans (`Plan`)
- [x] **DB:** Add `Plan` + `User.planId`, `customMaxPlaces`, `customMaxAttachmentsPerPlace`; seed `free` / `pro` / `unlimited` plans and backfill existing users.
- [x] **API:** Enforce `maxPlaces` inside a Prisma `$transaction` on `POST /places` (`403 PLACE_LIMIT_REACHED`) and add `GET /users/me/usage`.
- [x] **Web:** Create `useUsage.ts`, display `used / max` quota in Profile & Add Place drawer, and show limit-reached notice.
- [x] **Done when:** A user on `free` (10/10) is blocked from creating an 11th place (even with parallel requests) and sees the quota message.

#### Step 4 — Pin Sharing & Deep Links
- [x] **DB:** Add `PlaceShare` table and run migration.
- [x] **API:** Add `POST /places/:id/share` (author-only, uniform `200`, blocks self-share), `GET /places/:id/shares`, `DELETE /places/:id/share/:userId`, and include shared pins in `GET /places` + `PlacePolicy.canView`.
- [x] **Web:** Create `usePlaceShare.ts`, add Copy Link (`/?spot=<id>`) + Share-by-email UI on `SpotDetailCard.vue`, and handle `404` on `/?spot=<id>`.
- [x] **Done when:** User A can share a `PRIVATE` pin with User B (who can then view it), and opening `/?spot=<id>` flies to the pin or shows a clean `404` message.

#### Step 5 — Spot Image Attachments (`Attachment` + `PlaceImage`)
- [ ] **Deps:** Approve & install `sharp` (and `@types/multer` if needed).
- [ ] **DB:** Add `Attachment` + `PlaceImage` tables and run migration.
- [ ] **API:** Create `StorageService` (local disk first), `AttachmentsModule` (`POST /attachments` with magic-byte check + `sharp` WebP/EXIF strip, `DELETE /attachments/:id`), `PATCH /places/:id/attachments/order`, `maxAttachmentsPerPlace` check, and 24h orphan cleanup.
- [ ] **Web:** Add multi-image upload with progress, reorder (index `0` = cover), and photo gallery in `SpotDetailCard.vue`.
- [ ] **Done when:** Uploaded photos are stripped of EXIF GPS, rendered on spot cards, reordered cleanly, and deleted from disk when removed or when the place is deleted.

---

## 1. Database Schema (`app/api/prisma/schema.prisma`)

```prisma
enum PlaceVisibility {
  PUBLIC
  PRIVATE
}

model Place {
  id           String          @id @default(cuid())
  name         String
  neighborhood String          @default("")
  notes        String          @default("")
  lat          Float           // CHECK (lat >= -90 AND lat <= 90) in migration SQL
  lng          Float           // CHECK (lng >= -180 AND lng <= 180) in migration SQL
  visibility   PlaceVisibility @default(PUBLIC)
  categoryId   String
  authorId     String
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  category Category     @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  author   User         @relation(fields: [authorId], references: [id], onDelete: Cascade)
  images   PlaceImage[]
  saves    SavedPlace[]
  shares   PlaceShare[]

  @@index([authorId])
  @@index([categoryId])
  @@index([visibility, createdAt])
  @@index([lat, lng])
}

// Generic media table (reusable for PlaceImage, User avatars, etc.)
model Attachment {
  id           String   @id @default(cuid())
  storageKey   String   @unique // Key in local disk or S3/R2; URL is derived at runtime
  mimeType     String   // Normalized to "image/webp" after sharp re-encode
  sizeBytes    Int
  width        Int
  height       Int
  uploadedById String
  createdAt    DateTime @default(now())

  uploadedBy  User         @relation(fields: [uploadedById], references: [id], onDelete: Cascade)
  placeImages PlaceImage[]

  @@index([uploadedById, createdAt])
}

// Join table linking attachments to places; cover image is lowest sortOrder (0)
model PlaceImage {
  placeId      String
  attachmentId String
  sortOrder    Int     @default(0)
  altText      String?

  place      Place      @relation(fields: [placeId], references: [id], onDelete: Cascade)
  attachment Attachment @relation(fields: [attachmentId], references: [id], onDelete: Cascade)

  @@id([placeId, attachmentId])
  @@index([placeId, sortOrder])
}

model SavedPlace {
  userId    String
  placeId   String
  createdAt DateTime @default(now())

  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  place Place @relation(fields: [placeId], references: [id], onDelete: Cascade)

  @@id([userId, placeId])
  @@index([userId, createdAt])
}

model PlaceShare {
  id           String   @id @default(cuid())
  placeId      String
  sharedById   String
  sharedWithId String
  createdAt    DateTime @default(now())

  place      Place @relation(fields: [placeId], references: [id], onDelete: Cascade)
  sharedBy   User  @relation("SharesSent", fields: [sharedById], references: [id], onDelete: Cascade)
  sharedWith User  @relation("SharesReceived", fields: [sharedWithId], references: [id], onDelete: Cascade)

  @@unique([placeId, sharedWithId])
  @@index([sharedWithId, createdAt])
}

model Plan {
  id                     String   @id @default(cuid())
  slug                   String   @unique // "free", "pro", "unlimited"
  name                   String
  maxPlaces              Int?     // null = unlimited (only for unlimited tier)
  maxAttachmentsPerPlace Int      @default(3)
  priceCents             Int      @default(0)
  isDefault              Boolean  @default(false)
  isActive               Boolean  @default(true)
  createdAt              DateTime @default(now())
  updatedAt              DateTime @updatedAt

  users User[]
}
```

**Additions to existing models:**
- `Category`: `places Place[]`
- `User`:
  - `planId String?` + `plan Plan? @relation(fields: [planId], references: [id])`
  - `customMaxPlaces Int?`
  - `customMaxAttachmentsPerPlace Int?`
  - `places Place[]`, `attachments Attachment[]`, `savedPlaces SavedPlace[]`, `sharesSent PlaceShare[] @relation("SharesSent")`, `sharesReceived PlaceShare[] @relation("SharesReceived")`
- **Search Index (Migration SQL):** Add `CREATE EXTENSION IF NOT EXISTS pg_trgm;` and a GIN trigram index on `Place(name, neighborhood, notes)` so `search` does not full-scan.

---

## 2. Authorization & `PlacePolicy` Matrix

Centralize all authorization in a `PlacePolicy` service (`app/api/src/modules/places/place.policy.ts`) rather than scattering checks across controllers.

> **Legacy Permission Note:** Existing seed permissions in `app/api/prisma/seed-permissions.ts` use `cafe:read`, `cafe:create`, `cafe:update`, `cafe:delete`. Keep `cafe:*` (or migrate to `place:*` in a dedicated permission migration). Admins with `cafe:update` / `cafe:delete` can moderate `PUBLIC` places, but **cannot** view or edit other users' `PRIVATE` places unless explicitly shared.
> **Privacy Rule:** Unauthorized access to a `PRIVATE` place **always returns `404 Not Found`** (never `403`) so private place IDs cannot be probed.

| Actor | View `PUBLIC` | View `PRIVATE` | Create | Edit / Attach | Delete | Share w/ User |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Anonymous** | Yes | No (`404`) | No (`401`) | No (`401`) | No (`401`) | No (`401`) |
| **Other Auth User** | Yes | No (`404`) | Yes (JWT) | No (`403`) | No (`403`) | No (`403`) |
| **Shared User** | Yes | Yes | Yes (JWT) | No (`403`) | No (`403`) | No (`403`) |
| **Owner (`authorId`)** | Yes | Yes | Yes (JWT) | Yes | Yes | Yes |
| **Admin (`cafe:update/delete`)** | Yes | No (`404`) | Yes (JWT) | `PUBLIC` only | `PUBLIC` only | No (`403`) |

---

## 3. API Design & Error Envelope

> **Base Prefix:** All API routes in `app/api/` are mounted under the global prefix `/api/v1` (e.g. `/api/v1/places`, `/api/v1/attachments`).

### 3.1 Standard Error Envelope & Error Codes

All error responses use:
```json
{
  "statusCode": 403,
  "code": "PLACE_LIMIT_REACHED",
  "message": "You have reached your plan limit of 10 places.",
  "details": { "used": 10, "limit": 10, "plan": "free" }
}
```

| Code | HTTP | Trigger |
| :--- | :--- | :--- |
| `PLACE_NOT_FOUND` | `404` | Place does not exist or is `PRIVATE` and caller lacks access |
| `PLACE_LIMIT_REACHED` | `403` | User hit `maxPlaces` quota on `POST /places` |
| `ATTACHMENT_LIMIT_REACHED` | `403` | Place hit `maxAttachmentsPerPlace` quota |
| `PENDING_UPLOAD_LIMIT_REACHED` | `429` | User exceeded max unattached uploads (e.g. 10 pending) |
| `INVALID_ATTACHMENT` | `400` | `attachmentId` not found, already attached, or owned by another user |
| `INVALID_FILE_TYPE` | `400` | File magic bytes are not JPEG, PNG, or WebP |
| `FILE_TOO_LARGE` | `413` | File exceeds multer 5 MB limit |
| `INVALID_FILTER_COMBINATION` | `400` | `filter=nearby` missing `lat`/`lng`/`radiusKm`, or `filter=saved` unauthenticated |
| `SHARE_SELF_FORBIDDEN` | `400` | User attempted to share a place with themselves |

### 3.2 Places Endpoints (`app/api/src/modules/places/`)

| Method | Route | Auth / Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/places` | Optional JWT | Paginated viewport query (`bbox`, `limit`, `cursor`) → `{ items, nextCursor }` |
| `GET` | `/places/:id` | Optional JWT (`PlacePolicy.canView`) | Single place + ordered images (`404` if private & unauthorized) |
| `POST` | `/places` | JWT | Create place in a transaction (checks quota, attaches `attachmentIds`) |
| `PATCH` | `/places/:id` | JWT + `PlacePolicy.canEdit` | Update fields, add `addAttachmentIds`, remove `removeAttachmentIds` |
| `PATCH` | `/places/:id/attachments/order` | JWT + `PlacePolicy.canEdit` | Reorder images via `attachmentIds: string[]` (`sortOrder = index`) |
| `DELETE` | `/places/:id` | JWT + `PlacePolicy.canDelete` | Delete place + delete storage files for orphaned attachments |
| `POST` | `/places/:id/save` | JWT + `PlacePolicy.canView` | Save place (idempotent) |
| `DELETE` | `/places/:id/save` | JWT | Unsave place |
| `POST` | `/places/:id/share` | JWT + `PlacePolicy.canShare` | Share with user by `email` (returns uniform `200` to prevent email enumeration) |
| `GET` | `/places/:id/shares` | JWT + `PlacePolicy.canShare` | List users a place is shared with |
| `DELETE` | `/places/:id/share/:userId` | JWT + `PlacePolicy.canShare` | Revoke share access |

**`GET /places` Query & Response Rules:**
- **Query DTO:** `bbox` (`minLng,minLat,maxLng,maxLat`), `limit` (default `50`, max `100`), `cursor`, `search`, `categorySlug`, `filter` (`all | nearby | saved`), `lat`, `lng`, `radiusKm` (max `50`).
- **Response Serializer:** Never expose `author.email`. Compute `saved` (via filtered `SavedPlace` join for current user) and `isOwner` in the query to avoid N+1. Build image `url` from `Attachment.storageKey` via `StorageService`.

### 3.3 Attachments & Storage (`app/api/src/modules/attachments/`)

| Method | Route | Auth / Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/attachments` | JWT + Rate Limit | Upload image (`multipart/form-data`), return `Attachment` |
| `DELETE` | `/attachments/:id` | JWT + uploader/owner | Delete `Attachment` row + delete file via `StorageService` |

**Upload & Cleanup Security Rules:**
- **Validation:** Enforce 5 MB max at multer level; verify **magic bytes** (JPEG/PNG/WebP), not client `mimeType`.
- **EXIF Stripping & Normalization:** Re-encode with `sharp` to `image/webp` (strips GPS/EXIF metadata, populates `width` & `height`).
- **Storage Abstraction:** `StorageService` interface with `LocalStorageService` (dev) and `S3StorageService` (prod). Generate random UUID/cuid `storageKey` (never use client filename).
- **Orphan Prevention:** Cap pending unattached uploads per user (e.g. `10`), validate `uploadedById === currentUser.id` and `placeImages.length === 0` when attaching, and run a scheduled cleanup job deleting unattached `Attachment` rows + storage files older than 24 hours.
- **Cascade File Cleanup:** Deleting a `Place` only cascades `PlaceImage` rows (not `Attachment` rows). In `DELETE /places/:id` (and on `User` delete), explicitly collect affected `Attachment` IDs + `storageKey`s, delete unreferenced `Attachment` rows in the DB transaction, and delete files via `StorageService` after commit (or via cleanup queue).
- **Step 5 Dependencies:** `sharp` (and `@types/multer` if needed; `@aws-sdk/client-s3` when enabling S3/R2) must be installed before implementing Step 5. Steps 1–4 require no new packages.

### 3.4 Quotas & Usage (`Plan`)

- **Safe Fallback:** Never treat `user.planId === null` as unlimited. Always resolve `const plan = user.plan ?? defaultPlan` first so `unlimited` (`plan.maxPlaces === null`) is preserved instead of falling back to `free`:
  - `maxPlaces = user.customMaxPlaces ?? plan.maxPlaces` (`null` = unlimited)
  - `maxAttachmentsPerPlace = user.customMaxAttachmentsPerPlace ?? plan.maxAttachmentsPerPlace`
- **Race-Condition Prevention:** Run the `count` check and `create` inside a serializable/locked Prisma `$transaction` for both `POST /places` and attaching images.
- **Usage Endpoint:** `GET /users/me/usage` → `{ usedPlaces, maxPlaces, maxAttachmentsPerPlace, plan: { slug, name } }`.

---

## 4. Frontend (`app/web/`)

- **Types (`app/web/app/types/map.ts`):** Rename `CafeSpot` to `Place` (`id`, `name`, `neighborhood`, `notes`, `coordinates`, `visibility`, `categoryId`, `categorySlug`, `images: PlaceImageItem[]`, `author`, `saved`, `isOwner`, `createdAt`).
- **Split Composables:** Replace monolithic `useMapSpots.ts` growth with focused composables:
  - `usePlaces.ts` — viewport `bbox` fetching (debounced on map move), create/edit/delete.
  - `useSavedPlaces.ts` — optimistic save toggle with rollback on error; derive `savedCount` from state.
  - `usePlaceShare.ts` — share with user + copy `/?spot=<id>` link.
  - `useUsage.ts` — fetch `GET /users/me/usage` and expose quota state.
- **Deep Link (`/?spot=<id>`):** Fetch `/places/:id` on load; if `404`, show a clear toast/banner ("This pin is private or was removed").
- **Upload UX:** Client-side type/size validation before upload, per-file upload progress & error display, drag/button reorder (index `0` = cover), and `ATTACHMENT_LIMIT_REACHED` handling.
- **i18n (`en.ts` & `km.ts`):** Use namespaced keys (`place.form.name`, `place.quota.limitReached`, `place.share.copyLink`) and keep `en.ts` and `km.ts` key parity.

---

## 5. Migration, Seed, Acceptance Criteria & Test Plan

### 5.1 Migration & Seed Plan
1. Seed default `Plan` rows (`free`: `maxPlaces: 10, maxAttachmentsPerPlace: 3, isDefault: true`; `pro`: `maxPlaces: 100, maxAttachmentsPerPlace: 10`; `unlimited`: `maxPlaces: null`).
2. Backfill existing `User` rows with `planId = freePlan.id`.
3. Add `CHECK` constraints for `lat`/`lng` and `pg_trgm` GIN index in migration SQL.

### 5.2 Acceptance Criteria
- User at `10/10` places receives `403 PLACE_LIMIT_REACHED` (even under concurrent requests) and UI displays upgrade notice.
- Uploading a JPEG with GPS EXIF produces a WebP file with EXIF stripped and `width`/`height` populated.
- Accessing another user's `PRIVATE` place returns `404`, and deep-linking `/?spot=<id>` shows a graceful message.
- Deleting a place removes its `Place`, `PlaceImage`, `Attachment` rows, and underlying storage files.
- Sharing with an unknown email returns the same `200` response as a known email; sharing with self returns `400 SHARE_SELF_FORBIDDEN`.

### 5.3 Test Plan
- **Unit Tests:** `PlacePolicy` (full matrix), quota calculation & fallback, `sharp` EXIF-strip/magic-byte validation.
- **E2E Tests:** Permission matrix across all actors, concurrent `POST /places` quota race test, upload validation & orphan attachment claiming attempt.
- **Frontend Verification:** `pnpm --dir app/web build` + smoke test for Drop Pin, Save toggle, and `/?spot=<id>` `404` handling.

### 5.4 Cross-Cutting
- **Activity Logs:** Log `place:create`, `place:update`, `place:delete`, `place:share`, `place:save`, `place:unsave`, `attachment:upload`, `attachment:delete`, `place:images_reorder` **after** the DB transaction commits.
- **Postman Sync:** Update `app/api/postman/kafe.postman_collection.json` and run `pnpm --dir app/api postman:sync -- --validate`.
- **Verification Gate:** `pnpm --dir app/api build && pnpm --dir app/api lint && pnpm --dir app/api test` and `pnpm --dir app/web build`.
