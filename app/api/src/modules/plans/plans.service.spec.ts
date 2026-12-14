import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryCacheService } from '../cache/in-memory-cache.service.js';
import { PlansService } from './plans.service.js';

function createMockPrisma() {
  const prisma = {
    plan: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  prisma.$transaction.mockImplementation(
    async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
  );

  return prisma;
}

describe('PlansService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: PlansService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new PlansService(prisma as never, new InMemoryCacheService());
  });

  it('caches active plans and invalidates on create', async () => {
    prisma.plan.findMany.mockResolvedValue([{ id: 'p1', slug: 'free', name: 'Free' }]);

    await service.listActivePlans();
    await service.listActivePlans();
    expect(prisma.plan.findMany).toHaveBeenCalledTimes(1);

    prisma.plan.findUnique.mockResolvedValue(null);
    prisma.plan.create.mockResolvedValue({ id: 'p2', slug: 'pro', name: 'Pro' });
    await service.createPlan({ slug: 'pro', name: 'Pro', maxPlaces: 100, priceCents: 499 });

    await service.listActivePlans();
    expect(prisma.plan.findMany).toHaveBeenCalledTimes(2);
  });

  it('throws ConflictException when creating a duplicate slug', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'p1', slug: 'pro' });

    await expect(
      service.createPlan({ slug: 'pro', name: 'Pro' }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents deleting the default plan or a plan with users', async () => {
    prisma.plan.findUnique.mockResolvedValueOnce({
      id: 'p1',
      slug: 'free',
      isDefault: true,
      _count: { users: 0 },
    });
    await expect(service.deletePlan('p1')).rejects.toThrow(BadRequestException);

    prisma.plan.findUnique.mockResolvedValueOnce({
      id: 'p2',
      slug: 'pro',
      isDefault: false,
      _count: { users: 2 },
    });
    await expect(service.deletePlan('p2')).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when updating a missing plan', async () => {
    prisma.plan.findUnique.mockResolvedValue(null);

    await expect(service.updatePlan('missing', { name: 'Plus' })).rejects.toThrow(
      NotFoundException,
    );
  });
});
