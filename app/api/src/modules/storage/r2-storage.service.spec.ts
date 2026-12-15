import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { R2StorageService } from './r2-storage.service.js';

const sendMock = vi.fn();

vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@aws-sdk/client-s3')>();
  return {
    ...actual,
    S3Client: vi.fn(function MockS3Client() {
      return { send: sendMock };
    }),
  };
});

describe('R2StorageService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue({});
    process.env.R2_ENDPOINT = 'https://account.r2.cloudflarestorage.com/';
    process.env.R2_BUCKET = 'kefe';
    process.env.R2_ACCESS_KEY_ID = 'test-access-key';
    process.env.R2_SECRET_ACCESS_KEY = 'test-secret-key';
    process.env.R2_PUBLIC_URL = 'https://cdn.kafe.app/';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('throws when required R2 env vars are missing', () => {
    delete process.env.R2_BUCKET;
    expect(() => new R2StorageService()).toThrow('Missing required environment variable for R2 storage: R2_BUCKET');
  });

  it('uploads buffer with normalized key and webp content type', async () => {
    const service = new R2StorageService();
    const payload = Buffer.from('webp-bytes');

    await service.save('/places/abc.webp', payload);

    expect(sendMock).toHaveBeenCalledTimes(1);
    const command = sendMock.mock.calls[0]?.[0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'kefe',
      Key: 'places/abc.webp',
      Body: payload,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    });
  });

  it('deletes object with normalized key', async () => {
    const service = new R2StorageService();

    await service.delete('places/abc.webp');

    expect(sendMock).toHaveBeenCalledTimes(1);
    const command = sendMock.mock.calls[0]?.[0] as DeleteObjectCommand;
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'kefe',
      Key: 'places/abc.webp',
    });
  });

  it('builds public URL without double slashes', () => {
    const service = new R2StorageService();
    expect(service.getUrl('/places/abc.webp')).toBe('https://cdn.kafe.app/places/abc.webp');
  });

  it('rejects path traversal keys', async () => {
    const service = new R2StorageService();
    await expect(service.save('../secret.webp', Buffer.from('x'))).rejects.toThrow('Invalid storage key');
    expect(() => service.getUrl('places/../../secret.webp')).toThrow('Invalid storage key');
  });
});
