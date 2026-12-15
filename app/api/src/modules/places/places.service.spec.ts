import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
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
  tags: [] as string[],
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
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    plan: {
      findFirst: vi.fn(),
    },
    category: {
      findFirst: vi.fn(),
    },
    savedPlace: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    placeShare: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    attachment: {
      count: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    placeImage: {
      count: vi.fn(),
      findMany: vi.fn(),
      createMany: vi.fn(),
      deleteMany: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn(),
    },
    $executeRaw: vi.fn(),
    $transaction: vi.fn(),
  };

  const storage = {
    save: vi.fn(),
    delete: vi.fn(),
    getUrl: vi.fn((key: string) => `http://localhost:3001/uploads/${key}`),
  };

  const policy = new PlacePolicy();
  let service: PlacesService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    );
    prisma.user.findUnique.mockResolvedValue({
      customMaxPlaces: null,
      customMaxAttachmentsPerPlace: null,
      plan: { slug: 'free', name: 'Free', maxPlaces: 100, maxAttachmentsPerPlace: 2 },
    });
    prisma.place.count.mockResolvedValue(0);
    service = new PlacesService(prisma as never, policy, storage);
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

  it('filters places by normalized categorySlug and multiple tags using hasEvery', async () => {
    prisma.place.findMany.mockResolvedValue([
      makePlaceRecord({ id: 'p-tagged', tags: ['wifi', 'quiet', 'outlets'] }),
    ]);

    const result = await service.listPlaces(
      { categorySlug: '  CAFE ', tags: 'WiFi, quiet, wifi', search: 'Brown' },
      mockActor,
    );

    expect(result.items).toHaveLength(1);
    expect(prisma.place.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { category: { slug: 'cafe' } },
            { tags: { hasEvery: ['wifi', 'quiet'] } },
          ]),
        }),
      }),
    );
  });

  it('returns empty results without querying DB when tags contains an unsupported slug', async () => {
    const result = await service.listPlaces({ tags: 'wifi,nonexistent-tag' }, mockActor);

    expect(result).toEqual({ items: [], nextCursor: null });
    expect(prisma.place.findMany).not.toHaveBeenCalled();
  });

  it('rejects nearby filter without lat, lng, and radiusKm', async () => {
    await expect(service.listPlaces({ filter: 'nearby' }, mockActor)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('sorts nearby places closest-first, filters outside radiusKm, and includes distanceKm', async () => {
    const nearPlace = makePlaceRecord({ id: 'near', lat: 11.558, lng: 104.929 });
    const midPlace = makePlaceRecord({ id: 'mid', lat: 11.568, lng: 104.935 });
    const cornerOutsidePlace = makePlaceRecord({ id: 'corner', lat: 11.58, lng: 104.955 });
    prisma.place.findMany.mockResolvedValue([midPlace, cornerOutsidePlace, nearPlace]);

    const result = await service.listPlaces(
      { filter: 'nearby', lat: 11.5564, lng: 104.9282, radiusKm: 3 },
      mockActor,
    );

    expect(result.items.map((item) => item.id)).toEqual(['near', 'mid']);
    expect(result.items[0]?.distanceKm).toBeDefined();
    expect(result.items[0]!.distanceKm!).toBeLessThan(result.items[1]!.distanceKm!);
  });

  it('filters mine places by actorId and requires authentication', async () => {
    await expect(service.listPlaces({ filter: 'mine' })).rejects.toThrow(UnauthorizedException);

    prisma.place.findMany.mockResolvedValue([makePlaceRecord({ id: 'mine-1' })]);
    const result = await service.listPlaces({ filter: 'mine' }, mockActor);

    expect(result.items).toHaveLength(1);
    expect(prisma.place.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([{ authorId: mockActor.id }]),
        }),
      }),
    );
  });

  it('filters public places excluding current actor own pins when signed in', async () => {
    prisma.place.findMany.mockResolvedValue([
      makePlaceRecord({ id: 'pub-1', authorId: 'other-user' }),
    ]);

    const result = await service.listPlaces({ filter: 'public' }, mockActor);

    expect(result.items).toHaveLength(1);
    expect(prisma.place.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            { visibility: 'PUBLIC', authorId: { not: mockActor.id } },
          ]),
        }),
      }),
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

  it('computes saved=true when the actor has a SavedPlace row', async () => {
    prisma.place.findMany.mockResolvedValue([
      makePlaceRecord({ id: 'p1', saves: [{ placeId: 'p1' }] }),
      makePlaceRecord({ id: 'p2', saves: [] }),
    ]);

    const result = await service.listPlaces({ filter: 'saved' }, mockActor);

    expect(result.items[0]?.saved).toBe(true);
    expect(result.items[1]?.saved).toBe(false);
    expect(prisma.place.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([{ saves: { some: { userId: mockActor.id } } }]),
        }),
      }),
    );
  });

  it('rejects filter=saved for unauthenticated callers', async () => {
    await expect(service.listPlaces({ filter: 'saved' })).rejects.toThrow(UnauthorizedException);
  });

  it('saves a visible place idempotently for the actor', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'other-user',
      visibility: 'PUBLIC',
    });
    prisma.savedPlace.upsert.mockResolvedValue({ userId: 'user-1', placeId: 'place-1' });

    const res = await service.savePlace('place-1', mockActor);
    expect(res).toEqual({ id: 'place-1', saved: true });
    expect(prisma.savedPlace.upsert).toHaveBeenCalledWith({
      where: { userId_placeId: { userId: 'user-1', placeId: 'place-1' } },
      create: { userId: 'user-1', placeId: 'place-1' },
      update: {},
    });
  });

  it('returns 404 when saving another user private place', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'other-user',
      visibility: 'PRIVATE',
    });

    await expect(service.savePlace('place-1', mockActor)).rejects.toThrow(NotFoundException);
    expect(prisma.savedPlace.upsert).not.toHaveBeenCalled();
  });

  it('unsaves a place idempotently for the actor', async () => {
    prisma.savedPlace.deleteMany.mockResolvedValue({ count: 1 });

    const res = await service.unsavePlace('place-1', mockActor);
    expect(res).toEqual({ id: 'place-1', saved: false });
    expect(prisma.savedPlace.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', placeId: 'place-1' },
    });
  });

  it('blocks creating a place with 403 PLACE_LIMIT_REACHED when quota is full', async () => {
    prisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });
    prisma.user.findUnique.mockResolvedValue({
      customMaxPlaces: null,
      plan: { slug: 'free', name: 'Free', maxPlaces: 100 },
    });
    prisma.place.count.mockResolvedValue(100);

    await expect(
      service.createPlace(
        { name: 'Eleventh Spot', categoryId: 'cat-1', lat: 11.5, lng: 104.9 },
        mockActor,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.place.create).not.toHaveBeenCalled();
  });

  it('allows creating a place on the unlimited plan (maxPlaces: null)', async () => {
    prisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });
    prisma.user.findUnique.mockResolvedValue({
      customMaxPlaces: null,
      plan: { slug: 'unlimited', name: 'Unlimited', maxPlaces: null },
    });
    prisma.place.create.mockResolvedValue(makePlaceRecord({ id: 'place-unlimited' }));

    const created = await service.createPlace(
      { name: 'Unlimited Spot', categoryId: 'cat-1', lat: 11.5, lng: 104.9 },
      mockActor,
    );

    expect(created.id).toBe('place-unlimited');
    expect(prisma.place.count).not.toHaveBeenCalled();
  });

  it('allows a recipient user to view a PRIVATE place shared with them', async () => {
    prisma.place.findUnique.mockResolvedValue(
      makePlaceRecord({
        id: 'place-private',
        authorId: 'other-user',
        visibility: 'PRIVATE',
        shares: [{ sharedWithId: 'user-1' }],
      }),
    );

    const place = await service.getPlaceById('place-private', mockActor);
    expect(place.id).toBe('place-private');
    expect(place.canShare).toBe(false);
  });

  it('returns uniform { shared: true } whether target email exists or not', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'user-1',
      visibility: 'PRIVATE',
    });
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-2', isActive: true });
    prisma.placeShare.upsert.mockResolvedValue({ id: 'share-1' });

    const foundRes = await service.sharePlace('place-1', { email: 'friend@example.com' }, mockActor);
    expect(foundRes).toEqual({ shared: true });
    expect(prisma.placeShare.upsert).toHaveBeenCalledTimes(1);

    prisma.user.findUnique.mockResolvedValueOnce(null);
    const missingRes = await service.sharePlace('place-1', { email: 'nobody@example.com' }, mockActor);
    expect(missingRes).toEqual({ shared: true });
    expect(prisma.placeShare.upsert).toHaveBeenCalledTimes(1);
  });

  it('blocks sharing a place with yourself', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'user-1',
      visibility: 'PUBLIC',
    });

    await expect(
      service.sharePlace('place-1', { email: 'USER1@example.com' }, mockActor),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.placeShare.upsert).not.toHaveBeenCalled();
  });

  it('blocks non-authors from sharing, listing shares, or revoking shares', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'other-user',
      visibility: 'PUBLIC',
    });

    await expect(
      service.sharePlace('place-1', { email: 'friend@example.com' }, mockActor),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.listShares('place-1', mockActor)).rejects.toThrow(ForbiddenException);
    await expect(service.revokeShare('place-1', 'user-2', mockActor)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('lists and revokes shares for the place author', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'user-1',
      visibility: 'PRIVATE',
    });
    prisma.placeShare.findMany.mockResolvedValue([
      {
        id: 'share-1',
        createdAt: new Date('2026-12-12T12:00:00.000Z'),
        sharedWith: {
          id: 'user-2',
          name: 'User Two',
          email: 'user2@example.com',
          avatarUrl: null,
        },
      },
    ]);

    const shares = await service.listShares('place-1', mockActor);
    expect(shares).toHaveLength(1);
    expect(shares[0]?.sharedWith.email).toBe('user2@example.com');

    prisma.placeShare.deleteMany.mockResolvedValue({ count: 1 });
    const revoked = await service.revokeShare('place-1', 'user-2', mockActor);
    expect(revoked).toEqual({ placeId: 'place-1', userId: 'user-2', revoked: true });
    expect(prisma.placeShare.deleteMany).toHaveBeenCalledWith({
      where: { placeId: 'place-1', sharedWithId: 'user-2' },
    });
  });

  it('blocks attaching more images than maxAttachmentsPerPlace on create', async () => {
    prisma.category.findFirst.mockResolvedValue({ id: 'cat-1' });

    await expect(
      service.createPlace(
        {
          name: 'Photo Spot',
          categoryId: 'cat-1',
          lat: 11.5,
          lng: 104.9,
          attachmentIds: ['a1', 'a2', 'a3'],
        },
        mockActor,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.place.create).not.toHaveBeenCalled();
  });

  it('reorders place images and deletes orphaned attachment files on place delete', async () => {
    prisma.place.findUnique.mockResolvedValue({
      id: 'place-1',
      authorId: 'user-1',
      visibility: 'PUBLIC',
      images: [{ attachmentId: 'a1' }],
    });
    prisma.placeImage.findMany.mockResolvedValue([
      { attachmentId: 'a1' },
      { attachmentId: 'a2' },
    ]);
    prisma.place.findUniqueOrThrow.mockResolvedValue(
      makePlaceRecord({
        id: 'place-1',
        images: [
          {
            sortOrder: 0,
            altText: null,
            attachment: { id: 'a2', storageKey: 'places/a2.webp', width: 100, height: 100 },
          },
          {
            sortOrder: 1,
            altText: null,
            attachment: { id: 'a1', storageKey: 'places/a1.webp', width: 100, height: 100 },
          },
        ],
      }),
    );

    const reordered = await service.reorderAttachments(
      'place-1',
      { attachmentIds: ['a2', 'a1'] },
      mockActor,
    );
    expect(reordered.images.map((i) => i.attachmentId)).toEqual(['a2', 'a1']);

    prisma.attachment.findMany.mockResolvedValue([{ id: 'a1', storageKey: 'places/a1.webp' }]);
    prisma.attachment.deleteMany.mockResolvedValue({ count: 1 });
    await service.deletePlace('place-1', mockActor);
    expect(storage.delete).toHaveBeenCalledWith('places/a1.webp');
  });
});
