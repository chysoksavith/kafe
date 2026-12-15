import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import type { StorageService } from './storage.interface.js';

const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

@Injectable()
export class R2StorageService implements StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor() {
    const endpoint = requireEnv('R2_ENDPOINT').replace(/\/+$/, '');
    const accessKeyId = requireEnv('R2_ACCESS_KEY_ID');
    const secretAccessKey = requireEnv('R2_SECRET_ACCESS_KEY');
    this.bucket = requireEnv('R2_BUCKET');
    this.publicBaseUrl = requireEnv('R2_PUBLIC_URL').replace(/\/+$/, '');

    this.client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  /** Uploads a buffer to the configured Cloudflare R2 bucket under a normalized key. */
  async save(key: string, buffer: Buffer): Promise<void> {
    const normalized = this.normalizeKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: normalized,
        Body: buffer,
        ContentType: inferContentType(normalized),
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  /** Deletes an object from the Cloudflare R2 bucket. */
  async delete(key: string): Promise<void> {
    const normalized = this.normalizeKey(key);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: normalized,
      }),
    );
  }

  /** Builds the public CDN/R2 URL for a stored object key. */
  getUrl(key: string): string {
    return `${this.publicBaseUrl}/${this.normalizeKey(key)}`;
  }

  /** Normalizes an object key and rejects empty or path-traversal segments. */
  private normalizeKey(key: string): string {
    const normalized = key.replace(/^\/+/, '');
    if (!normalized || normalized.split('/').includes('..')) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return normalized;
  }
}

/** Reads a required environment variable or throws a clear configuration error. */
function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable for R2 storage: ${name}`);
  }
  return value;
}

/** Infers the MIME content type from a file key extension. */
function inferContentType(key: string): string {
  const dotIndex = key.lastIndexOf('.');
  if (dotIndex === -1) {
    return 'application/octet-stream';
  }
  const ext = key.slice(dotIndex).toLowerCase();
  return CONTENT_TYPES[ext] ?? 'application/octet-stream';
}
