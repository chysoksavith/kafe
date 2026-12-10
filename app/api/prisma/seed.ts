import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';

try {
  process.loadEnvFile();
} catch {
  // .env is optional when DATABASE_URL is already in the environment
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to run seed');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const PERMISSIONS = [
  { key: 'cafe:read', group: 'cafes', description: 'View cafes' },
  { key: 'cafe:create', group: 'cafes', description: 'Pin a new cafe' },
  { key: 'cafe:update', group: 'cafes', description: 'Edit any cafe' },
  { key: 'cafe:delete', group: 'cafes', description: 'Delete any cafe' },
  { key: 'user:read', group: 'users', description: 'View user list' },
  { key: 'user:manage', group: 'users', description: 'Ban users or change roles' },
  { key: 'role:read', group: 'roles', description: 'View roles & permissions' },
  { key: 'role:manage', group: 'roles', description: 'Create/edit/delete roles' },
] as const;

const PUBLIC_USER_PERMISSION_KEYS = ['cafe:read', 'cafe:create'] as const;

async function main() {
  const permissionsByKey = new Map<string, string>();

  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { group: perm.group, description: perm.description },
      create: perm,
    });
    permissionsByKey.set(record.key, record.id);
  }

  const userRole = await prisma.role.upsert({
    where: { name: 'user' },
    update: { isSystem: true, isDefault: true },
    create: {
      name: 'user',
      label: 'Public User',
      description: 'Default role for public users',
      isSystem: true,
      isDefault: true,
    },
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    update: { isSystem: true, isDefault: false },
    create: {
      name: 'admin',
      label: 'Administrator',
      description: 'Full system access',
      isSystem: true,
      isDefault: false,
    },
  });

  await prisma.rolePermission.createMany({
    data: PUBLIC_USER_PERMISSION_KEYS.map((key) => ({
      roleId: userRole.id,
      permissionId: permissionsByKey.get(key)!,
    })),
    skipDuplicates: true,
  });

  await prisma.rolePermission.createMany({
    data: Array.from(permissionsByKey.values()).map((permissionId) => ({
      roleId: adminRole.id,
      permissionId,
    })),
    skipDuplicates: true,
  });

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@kafe.local')
    .trim()
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';
  const passwordHash = await argon2.hash(adminPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: 'Kafe Admin',
      passwordHash,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  console.log(
    `Seeded ${PERMISSIONS.length} permissions, roles (user, admin), and admin user (${adminEmail}).`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
