import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PERMISSIONS, seedPermissions } from './seed-permissions.js';
import { DEFAULT_CATEGORIES, seedCategories } from './seed-categories.js';
import { seedPlans } from './seed-plans.js';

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

/** Seeds default roles, all permissions, and initial admin/super-admin accounts. */
async function main() {
  await prisma.role.upsert({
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

  const superAdminRole = await prisma.role.upsert({
    where: { name: 'super-admin' },
    update: { isSystem: true, isDefault: false },
    create: {
      name: 'super-admin',
      label: 'Super Administrator',
      description: 'Unrestricted access to all resources',
      isSystem: true,
      isDefault: false,
    },
  });

  await seedPermissions(prisma);
  await seedCategories(prisma);
  await seedPlans(prisma);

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

  const superAdminEmail = (
    process.env.SEED_SUPER_ADMIN_EMAIL ?? 'superadmin@kafe.local'
  )
    .trim()
    .toLowerCase();
  const superAdminPassword =
    process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'SuperAdmin123!';
  const superAdminPasswordHash = await argon2.hash(superAdminPassword);

  await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      name: 'Super Admin',
      passwordHash: superAdminPasswordHash,
      roleId: superAdminRole.id,
      isActive: true,
    },
  });

  console.log(
    `Seeded ${PERMISSIONS.length} permissions, ${DEFAULT_CATEGORIES.length} categories, roles (user, admin, super-admin), and admin users (${adminEmail}, ${superAdminEmail}).`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
