import { pathToFileURL } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

export const PERMISSIONS = [
  { key: 'cafe:read', group: 'cafes', description: 'View cafes' },
  { key: 'cafe:create', group: 'cafes', description: 'Pin a new cafe' },
  { key: 'cafe:update', group: 'cafes', description: 'Edit any cafe' },
  { key: 'cafe:delete', group: 'cafes', description: 'Delete any cafe' },
  { key: 'user:read', group: 'users', description: 'View user list' },
  { key: 'user:manage', group: 'users', description: 'Ban users or change roles' },
  { key: 'role:read', group: 'roles', description: 'View roles & permissions' },
  { key: 'role:manage', group: 'roles', description: 'Create/edit/delete roles' },
  { key: 'category:manage', group: 'categories', description: 'Create/edit/delete map categories' },
  { key: 'error-log:read', group: 'error-logs', description: 'View system error logs' },
  { key: 'error-log:manage', group: 'error-logs', description: 'Clean up or delete error logs' },
  { key: 'activity-log:read', group: 'activity-logs', description: 'View user and admin activity logs' },
  { key: 'activity-log:manage', group: 'activity-logs', description: 'Clean up or delete activity logs' },
] as const;

export const PUBLIC_USER_PERMISSION_KEYS = ['cafe:read', 'cafe:create'] as const;

/** Upserts all permissions and syncs them to admin, super-admin, and default user roles. */
export async function seedPermissions(prisma: PrismaClient) {
  const permissionsByKey = new Map<string, string>();

  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { group: perm.group, description: perm.description },
      create: perm,
    });
    permissionsByKey.set(record.key, record.id);
  }

  const allPermissionIds = Array.from(permissionsByKey.values());

  const adminRoles = await prisma.role.findMany({
    where: { name: { in: ['admin', 'super-admin'] } },
    select: { id: true },
  });

  if (adminRoles.length > 0) {
    await prisma.rolePermission.createMany({
      data: adminRoles.flatMap((role) =>
        allPermissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      ),
      skipDuplicates: true,
    });
  }

  const userRole = await prisma.role.findUnique({
    where: { name: 'user' },
    select: { id: true },
  });

  if (userRole) {
    await prisma.rolePermission.createMany({
      data: PUBLIC_USER_PERMISSION_KEYS.map((key) => ({
        roleId: userRole.id,
        permissionId: permissionsByKey.get(key)!,
      })),
      skipDuplicates: true,
    });
  }

  return permissionsByKey;
}

/** Runs standalone permission seeding when executed directly as a CLI script. */
async function runStandalone() {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when DATABASE_URL is already in the environment
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run permission seed');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    await seedPermissions(prisma);
    console.log(
      `Seeded ${PERMISSIONS.length} permissions and synced admin/super-admin roles.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  await runStandalone();
}
