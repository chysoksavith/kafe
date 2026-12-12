import { pathToFileURL } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

export const DEFAULT_CATEGORIES = [
  {
    slug: 'cafe',
    nameEn: 'Café',
    nameKm: 'កាហ្វេ',
    icon: 'coffee',
    color: '#92400e',
    sortOrder: 1,
    isDefault: true,
    isActive: true,
  },
  {
    slug: 'food',
    nameEn: 'Food',
    nameKm: 'ម្ហូបអាហារ',
    icon: 'utensils',
    color: '#dc2626',
    sortOrder: 2,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'bakery',
    nameEn: 'Bakery & Dessert',
    nameKm: 'នំ និងបង្អែម',
    icon: 'cake',
    color: '#d97706',
    sortOrder: 3,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'spot',
    nameEn: 'Favorite Spot',
    nameKm: 'កន្លែងចូលចិត្ត',
    icon: 'map-pin',
    color: '#2563eb',
    sortOrder: 4,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'other',
    nameEn: 'Other',
    nameKm: 'ផ្សេងៗ',
    icon: 'tag',
    color: '#6b7280',
    sortOrder: 5,
    isDefault: false,
    isActive: true,
  },
] as const;

/** Upserts default map pin categories and ensures a single default category is active. */
export async function seedCategories(prisma: PrismaClient) {
  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        nameEn: category.nameEn,
        nameKm: category.nameKm,
        icon: category.icon,
        color: category.color,
        sortOrder: category.sortOrder,
        isActive: category.isActive,
      },
      create: category,
    });
  }

  const existingDefault = await prisma.category.findFirst({
    where: { isDefault: true, isActive: true },
    select: { id: true },
  });

  if (!existingDefault) {
    await prisma.category.update({
      where: { slug: 'cafe' },
      data: { isDefault: true, isActive: true },
    });
  }
}

/** Runs standalone category seeding when executed directly as a CLI script. */
async function runStandalone() {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when DATABASE_URL is already in the environment
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run category seed');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    await seedCategories(prisma);
    console.log(`Seeded ${DEFAULT_CATEGORIES.length} default categories.`);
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
