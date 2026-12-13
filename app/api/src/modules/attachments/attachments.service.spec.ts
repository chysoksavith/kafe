import { BadRequestException, ForbiddenException, HttpException } from '@nestjs/common';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { PlacePolicy } from '../places/place.policy.js';
import { AttachmentsService } from './attachments.service.js';

const mockActor: AuthenticatedUser = {
  id: 'user-1',
  email: 'user1@example.com',
  name: 'User One',
  isActive: true,
  role: { id: 'role-user', name: 'user', label: 'Public User' },
  permissions: [],
};

describe('AttachmentsService', () => {
  const prisma = {
    attachment: {
      count: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  const storage = {
    save: vi.fn(),
    delete: vi.fn(),
    getUrl: vi.fn((key: string) => `http://localhost:3001/uploads/${key}`),
  };

  const policy = new PlacePolicy();
  let service: AttachmentsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AttachmentsService(prisma as never, policy, storage);
  });

  it('rejects files with invalid magic bytes even if client mimetype claims image/png', async () => {
    const fakeFile = {
      buffer: Buffer.from('not-an-image-at-all-123456'),
      mimetype: 'image/png',
    };

    await expect(service.uploadImage(fakeFile, mockActor)).rejects.toThrow(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('blocks uploads when pending unattached count reaches 10', async () => {
    const pngBuffer = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .png()
      .toBuffer();

    prisma.attachment.count.mockResolvedValue(10);

    await expect(
      service.uploadImage({ buffer: pngBuffer }, mockActor),
    ).rejects.toThrow(HttpException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('strips EXIF metadata, converts to WebP, and saves attachment', async () => {
    const jpegWithExif = await sharp({
      create: { width: 4, height: 3, channels: 3, background: { r: 20, g: 100, b: 200 } },
    })
      .withMetadata({ exif: { IFD0: { Copyright: 'GPS-SECRET' } } })
      .jpeg()
      .toBuffer();

    prisma.attachment.count.mockResolvedValue(0);
    prisma.attachment.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'att-1',
        ...data,
        createdAt: new Date('2026-12-12T15:00:00.000Z'),
      }),
    );

    const res = await service.uploadImage(
      { buffer: jpegWithExif },
      mockActor,
    );

    expect(res.id).toBe('att-1');
    expect(res.mimeType).toBe('image/webp');
    expect(res.width).toBe(4);
    expect(res.height).toBe(3);
    expect(storage.save).toHaveBeenCalledTimes(1);

    const savedBuffer = storage.save.mock.calls[0]?.[1] as Buffer;
    const savedMeta = await sharp(savedBuffer).metadata();
    expect(savedMeta.format).toBe('webp');
    expect(savedMeta.exif).toBeUndefined();
  });

  it('resizes oversized images down to at most 1600px on the longest side', async () => {
    const largeJpeg = await sharp({
      create: { width: 2400, height: 1800, channels: 3, background: { r: 80, g: 120, b: 160 } },
    })
      .jpeg()
      .toBuffer();

    prisma.attachment.count.mockResolvedValue(0);
    prisma.attachment.create.mockImplementation(async ({ data }: any) => ({
      id: 'att-large',
      ...data,
      createdAt: new Date('2026-04-12T00:00:00.000Z'),
    }));

    const res = await service.uploadImage(
      { buffer: largeJpeg, mimetype: 'image/jpeg' },
      mockActor,
    );

    expect(res.width).toBe(1600);
    expect(res.height).toBe(1200);
  });

  it('prevents non-owners from deleting an attachment', async () => {
    prisma.attachment.findUnique.mockResolvedValue({
      id: 'att-1',
      storageKey: 'places/test.webp',
      uploadedById: 'other-user',
      placeImages: [{ place: { authorId: 'other-user', visibility: 'PRIVATE' } }],
    });

    await expect(service.deleteAttachment('att-1', mockActor)).rejects.toThrow(ForbiddenException);
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('cleans up orphaned attachments older than 24 hours', async () => {
    prisma.attachment.findMany.mockResolvedValue([
      { id: 'att-old', storageKey: 'places/old.webp' },
    ]);
    prisma.attachment.deleteMany.mockResolvedValue({ count: 1 });

    const count = await service.cleanupOrphanedAttachments();
    expect(count).toBe(1);
    expect(storage.delete).toHaveBeenCalledWith('places/old.webp');
  });
});
