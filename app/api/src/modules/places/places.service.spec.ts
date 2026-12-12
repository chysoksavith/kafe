import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { PlacePolicy } from './place.policy.js';
import { PlacesService } from './places.service.js';

const mockActor: AuthenticatedUser = {
  id: 'user-1',
  email: 'user1@example.com',
  name: 'User One',
  isActive: true,
  role: { id: 'role-user', name: 'user', label: 'Public User' },
  permissions: ['cafe:read', 'cafe:create'],
};

const makePlaceRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'place-1',
  name: 'Brown Coffee',
  neighborhood: 'BKK1',
  notes: 'Quiet workspace',
  lat: 11.5564,
  lng: 104.9282,
  visibility: 'PUBLIC' as const,
  categoryId: 'cat-1',
  authorId: 'user-1',
  createdAt: new Date('2026-12-12T10:00:00.000Z'),
  updatedAt: new Date('2026-12-12T10:00:00.000Z'),
  category: { id: 'cat-1', slug: 'cafe' },
  author: { id: 'user-1', name: 'User One', avatarUrl: null },
  ...overrides,
});

describe('PlacesService', () => {
  const prisma = {
    place: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    category: {
      findFirst: vi.fn(),
    },
  };

  const policy = new PlacePolicy();
  let service: PlacesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PlacesService(prisma as never, policy);
  });

  it('lists places with bbox filtering and cursor pagination', async () => {
    prisma.place.findMany.mockResolvedValue([
      makePlaceRecord({ id: 'p1' }),
      makePlaceRecord({ id: 'p2' }),
    ]);

    const result = await service.listPlaces(
      { bbox: '104.8,11.5,105.0,11.6', limit: 1 },
      mockActor,
    );

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe('p1');
    expect(result.items[0]?.coordinates).toEqual([104.9282, 11.5564]);
    expect(result.items[0]?.isOwner).toBe(true);
    expect(result.nextCursor).toBe('p1');
  });

  it('rejects nearby filter without lat, lng, and radiusKm', async () => {
    await expect(service.listPlaces({ filter: 'nearby' }, mockActor)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects malformed bbox strings', async () => {
    await expect(service.listPlaces({ bbox: 'invalid' }, mockActor)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('clamps unwrapped MapLibre bbox coordinates instead of failing with 400', async () => {
    prisma.place.findMany.mockResolvedValue([makePlaceRecord({ id: 'p1' })]);

    const result = await service.listPlaces(
      { bbox: '-3.9976,-45.7238,197.0667,82.2286', limit: 10 },
      mockActor,
    );

    expect(result.items).toHaveLength(1);
    expect(prisma.place.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              lat: { gte: -45.7238, lte: 82.2286 },
              lng: { gte: -3.9976, lte: 180 },
            },
          ]),
        }),
      }),
    );
  });

  it('returns 404 when a different user requests a PRIVATE place', async () => {
    prisma.place.findUnique.mockResolvedValue(
      makePlaceRecord({ authorId: 'other-user', visibility: 'PRIVATE' }),
    );

    await expect(service.getPlaceById('place-1', mockActor)).rejects.toThrow(NotFoundException);
  });

  it('creates a place after validating category exists', async () => {
    prisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });
    prisma.place.create.mockResolvedValue(makePlaceRecord());

    const created = await service.createPlace(
      {
        name: 'Brown Coffee',
        categoryId: 'cat-1',
        neighborhood: 'BKK1',
        notes: 'Quiet workspace',
        lat: 11.5564,
        lng: 104.9282,
      },
      mockActor,
    );

    expect(created.id).toBe('place-1');
    expect(prisma.place.create).toHaveBeenCalledTimes(1);
  });

  it('rejects creating a place with an invalid category', async () => {
    prisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.createPlace(
        { name: 'Test', categoryId: 'bad-cat', lat: 11.5, lng: 104.9 },
        mockActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('deletes a place owned by the actor', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'user-1',
      visibility: 'PUBLIC',
    });
    prisma.place.delete.mockResolvedValue({ id: 'place-1' });

    const res = await service.deletePlace('place-1', mockActor);
    expect(res).toEqual({ id: 'place-1' });
  });
});
