import type { PrismaClient } from '../src/generated/prisma/client.js';

export const DEFAULT_PLANS = [
  {
    slug: 'free',
    name: 'Free',
    maxPlaces: 100,
    maxAttachmentsPerPlace: 2,
    priceCents: 0,
    isDefault: true,
    isActive: true,
  },
  {
    slug: 'pro',
    name: 'Pro',
    maxPlaces: 100,
    maxAttachmentsPerPlace: 10,
    priceCents: 500,
    isDefault: false,
    isActive: true,
  },
  {
    slug: 'unlimited',
    name: 'Unlimited',
    maxPlaces: null,
    maxAttachmentsPerPlace: 25,
    priceCents: 1500,
    isDefault: false,
    isActive: true,
  },
] as const;

/** Seeds default pricing plans and backfills users without an assigned plan. */
export async function seedPlans(prisma: PrismaClient) {
  for (const plan of DEFAULT_PLANS) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      update: {
        name: plan.name,
        maxPlaces: plan.maxPlaces,
        maxAttachmentsPerPlace: plan.maxAttachmentsPerPlace,
        priceCents: plan.priceCents,
        isDefault: plan.isDefault,
        isActive: plan.isActive,
      },
      create: plan,
    });
  }

  const defaultPlan = await prisma.plan.findFirst({
    where: { isDefault: true, isActive: true },
    select: { id: true },
  });

  if (defaultPlan) {
    await prisma.user.updateMany({
      where: { planId: null },
      data: { planId: defaultPlan.id },
    });
  }
}
