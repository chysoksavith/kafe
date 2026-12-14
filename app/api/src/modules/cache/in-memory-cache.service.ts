import { Injectable } from '@nestjs/common';
import type { CacheService } from './cache.interface.js';

type CacheEntry = {
  value: unknown;
  expiresAt: number | null;
};

@Injectable()
export class InMemoryCacheService implements CacheService {
  private readonly store = new Map<string, CacheEntry>();

  /** Retrieves a cached value by key, evicting it if expired. */
  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }

    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }

    return entry.value as T;
  }

  /** Stores a value in memory with an optional TTL in milliseconds. */
  async set<T>(key: string, value: T, ttlMs?: number): Promise<void> {
    const expiresAt = ttlMs && ttlMs > 0 ? Date.now() + ttlMs : null;
    this.store.set(key, { value, expiresAt });
  }

  /** Deletes one or more keys from the in-memory store. */
  async del(...keys: string[]): Promise<void> {
    for (const key of keys) {
      this.store.delete(key);
    }
  }

  /** Deletes all keys starting with the given prefix. */
  async delByPrefix(prefix: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }
}
