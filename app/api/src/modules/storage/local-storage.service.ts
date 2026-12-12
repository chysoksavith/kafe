import { Injectable } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { StorageService } from './storage.interface.js';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads');
  private readonly publicBaseUrl = (
    process.env.API_PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3001}`
  ).replace(/\/+$/, '');

  /** Writes a buffer to the local uploads directory under a safe relative key. */
  async save(key: string, buffer: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, buffer);
  }

  /** Deletes a file from the local uploads directory if it exists. */
  async delete(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    try {
      await unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  /** Builds the public URL for a stored attachment key. */
  getUrl(key: string): string {
    const normalized = key.replace(/^\/+/, '');
    return `${this.publicBaseUrl}/uploads/${normalized}`;
  }

  /** Resolves a relative storage key inside uploadRoot and rejects path traversal. */
  private resolveSafePath(key: string): string {
    const normalized = key.replace(/^\/+/, '');
    const resolved = path.resolve(this.uploadRoot, normalized);
    if (!resolved.startsWith(`${this.uploadRoot}${path.sep}`)) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return resolved;
  }
}
