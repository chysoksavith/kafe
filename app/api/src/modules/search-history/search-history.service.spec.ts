import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchHistoryService } from './search-history.service.js';

describe('SearchHistoryService', () => {
  let service: SearchHistoryService;
  let prisma: {
    searchHistory: {
      findMany: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      searchHistory: {
        findMany: vi.fn(),
        upsert: vi.fn(),
        deleteMany: vi.fn(),
      },
    };
    service = new SearchHistoryService(prisma as never);
  });

  it('lists latest 10 search history items for the user', async () => {
    prisma.searchHistory.findMany.mockResolvedValue([
      { id: 'sh-1', query: 'matcha', updatedAt: new Date('2026-12-13T10:00:00.000Z') },
    ]);

    const items = await service.list('user-1');

    expect(items).toEqual([
      { id: 'sh-1', query: 'matcha', updatedAt: '2026-12-13T10:00:00.000Z' },
    ]);
  });

  it('rejects whitespace-only queries and trims stale items beyond 10', async () => {
    await expect(service.record('user-1', '   ')).rejects.toThrow(BadRequestException);

    prisma.searchHistory.upsert.mockResolvedValue({
      id: 'sh-11',
      query: 'brown coffee',
      updatedAt: new Date('2026-12-13T10:00:00.000Z'),
    });
    prisma.searchHistory.findMany.mockResolvedValue([{ id: 'sh-old' }]);
    prisma.searchHistory.deleteMany.mockResolvedValue({ count: 1 });

    const saved = await service.record('user-1', '  brown coffee  ');

    expect(saved.query).toBe('brown coffee');
    expect(prisma.searchHistory.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['sh-old'] } },
    });
  });

  it('scopes remove and clear to userId', async () => {
    prisma.searchHistory.deleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 3 });

    expect(await service.remove('user-1', 'sh-1')).toEqual({ deleted: true });
    expect(await service.clear('user-1')).toEqual({ cleared: 3 });
  });
});
