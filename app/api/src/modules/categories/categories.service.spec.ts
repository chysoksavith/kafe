import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryCacheService } from '../cache/in-memory-cache.service.js';
import { CategoriesService } from './categories.service.js';

function createMockPrisma() {
  const prisma = {
    category: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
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

describe('CategoriesService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: CategoriesService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new CategoriesService(prisma as never, new InMemoryCacheService());
  });

  it('lists active categories ordered by sortOrder', async () => {
    prisma.category.findMany.mockResolvedValue([{ id: 'c1', slug: 'cafe' }]);

    const result = await service.listCategories();

    expect(prisma.category.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    });
    expect(result).toHaveLength(1);
  });

  it('returns the active default category when present', async () => {
    const cafe = { id: 'c1', slug: 'cafe', isDefault: true, isActive: true };
    prisma.category.findFirst.mockResolvedValueOnce(cafe);

    const result = await service.getDefaultCategory();

    expect(result).toEqual(cafe);
    expect(prisma.category.findFirst).toHaveBeenCalledTimes(1);
  });

  it('falls back to the first active category if no default is flagged', async () => {
    const food = { id: 'c2', slug: 'food', isDefault: false, isActive: true };
    prisma.category.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(food);

    const result = await service.getDefaultCategory();

    expect(result).toEqual(food);
  });

  it('clears previous default when creating a new default category', async () => {
    prisma.category.findUnique.mockResolvedValue(null);
    prisma.category.create.mockResolvedValue({
      id: 'c3',
      slug: 'matcha',
      isDefault: true,
    });

    const result = await service.createCategory({
      slug: 'matcha',
      nameEn: 'Matcha',
      nameKm: 'ម៉ាត់ឆា',
      isDefault: true,
    });

    expect(prisma.category.updateMany).toHaveBeenCalledWith({
      where: { isDefault: true },
      data: { isDefault: false },
    });
    expect(result.slug).toBe('matcha');
  });

  it('auto-generates a unique slug from nameEn when slug is omitted', async () => {
    prisma.category.findUnique
      .mockResolvedValueOnce({ id: 'c1', slug: 'bubble-tea' })
      .mockResolvedValueOnce(null);
    prisma.category.create.mockResolvedValue({
      id: 'c4',
      slug: 'bubble-tea-2',
      nameEn: 'Bubble Tea',
    });

    const result = await service.createCategory({
      nameEn: 'Bubble Tea',
      nameKm: 'តែគុជ',
    });

    expect(result.slug).toBe('bubble-tea-2');
  });

  it('throws ConflictException when creating a duplicate slug', async () => {
    prisma.category.findUnique.mockResolvedValue({ id: 'c1', slug: 'cafe' });

    await expect(
      service.createCategory({
        slug: 'cafe',
        nameEn: 'Café',
        nameKm: 'កាហ្វេ',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents deleting the default category', async () => {
    prisma.category.findUnique.mockResolvedValue({
      id: 'c1',
      slug: 'cafe',
      isDefault: true,
    });

    await expect(service.deleteCategory('c1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws NotFoundException when deleting a missing category', async () => {
    prisma.category.findUnique.mockResolvedValue(null);

    await expect(service.deleteCategory('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('caches listCategories results and invalidates on create/update/delete', async () => {
    prisma.category.findMany.mockResolvedValue([{ id: 'c1', slug: 'cafe' }]);

    await service.listCategories();
    await service.listCategories();
    expect(prisma.category.findMany).toHaveBeenCalledTimes(1);

    prisma.category.findUnique.mockResolvedValue(null);
    prisma.category.create.mockResolvedValue({ id: 'c2', slug: 'tea' });
    await service.createCategory({ slug: 'tea', nameEn: 'Tea', nameKm: 'តែ' });

    await service.listCategories();
    expect(prisma.category.findMany).toHaveBeenCalledTimes(2);
  });
});
