import { afterEach, describe, expect, it, vi } from 'vitest';
import { InMemoryCacheService } from './in-memory-cache.service.js';

describe('InMemoryCacheService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores and retrieves values until TTL expires', async () => {
    vi.useFakeTimers();
    const cache = new InMemoryCacheService();

    await cache.set('k1', { ok: true }, 1000);
    expect(await cache.get<{ ok: boolean }>('k1')).toEqual({ ok: true });

    vi.advanceTimersByTime(1001);
    expect(await cache.get('k1')).toBeNull();
  });

  it('deletes keys individually and by prefix', async () => {
    const cache = new InMemoryCacheService();
    await cache.set('categories:active', [1]);
    await cache.set('categories:all', [1, 2]);
    await cache.set('other:key', 'keep');

    await cache.delByPrefix('categories:');

    expect(await cache.get('categories:active')).toBeNull();
    expect(await cache.get('categories:all')).toBeNull();
    expect(await cache.get('other:key')).toBe('keep');
  });
});
