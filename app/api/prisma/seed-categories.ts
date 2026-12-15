import { pathToFileURL } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

export const DEFAULT_CATEGORIES = [
  {
    slug: 'cafe',
    nameEn: 'Café',
    nameKm: 'ហាងកាហ្វេ',
    icon: 'coffee',
    color: '#92400e',
    sortOrder: 1,
    isDefault: true,
    isActive: true,
  },
  {
    slug: 'food',
    nameEn: 'Khmer & Dining',
    nameKm: 'ភោជនីយដ្ឋាន',
    icon: 'utensils',
    color: '#dc2626',
    sortOrder: 2,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'bbq-hotpot',
    nameEn: 'BBQ & Hotpot',
    nameKm: 'សាច់អាំង និងស៊ុប',
    icon: 'fire',
    color: '#e11d48',
    sortOrder: 3,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'street-food',
    nameEn: 'Street Food',
    nameKm: 'អាហារតាមផ្លូវ',
    icon: 'bowl-food',
    color: '#ea580c',
    sortOrder: 4,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'bakery',
    nameEn: 'Boba & Dessert',
    nameKm: 'តែគុជ និងបង្អែម',
    icon: 'cake',
    color: '#d97706',
    sortOrder: 5,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'drinks',
    nameEn: 'Pub & Rooftop',
    nameKm: 'ផាប់ និងរូហ្វថប',
    icon: 'martini-glass-citrus',
    color: '#7c3aed',
    sortOrder: 6,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'spot',
    nameEn: 'Chill & Study',
    nameKm: 'កន្លែងអង្គុយលេង',
    icon: 'map-pin',
    color: '#2563eb',
    sortOrder: 7,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'other',
    nameEn: 'Other',
    nameKm: 'ផ្សេងៗ',
    icon: 'tag',
    color: '#6b7280',
    sortOrder: 8,
    isDefault: false,
    isActive: true,
  },
] as const;

const REMOVED_SEED_SLUGS = [
  'milk-tea',
  'coworking',
  'park',
  'shopping',
  'attraction',
  'stay',
  'fitness',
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

  // Remove unused deprecated seed categories; deactivate if still referenced by places
  await prisma.category.deleteMany({
    where: {
      slug: { in: [...REMOVED_SEED_SLUGS] },
      places: { none: {} },
    },
  });
  await prisma.category.updateMany({
    where: { slug: { in: [...REMOVED_SEED_SLUGS] } },
    data: { isActive: false },
  });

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
