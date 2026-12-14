export const CACHE_SERVICE = Symbol('CACHE_SERVICE');

export interface CacheService {
  /** Retrieves a cached value by key, or null when missing or expired. */
  get<T>(key: string): Promise<T | null>;

  /** Stores a value under key with an optional TTL in milliseconds. */
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;

  /** Deletes one or more cache keys. */
  del(...keys: string[]): Promise<void>;

  /** Deletes all keys matching the given prefix (optional for external stores). */
  delByPrefix?(prefix: string): Promise<void>;
}
