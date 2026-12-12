import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityLogsService } from './activity-logs.service.js';

function createMockPrisma() {
  return {
    activityLog: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
}

describe('ActivityLogsService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let config: { get: ReturnType<typeof vi.fn> };
  let service: ActivityLogsService;

  beforeEach(() => {
    prisma = createMockPrisma();
    config = { get: vi.fn().mockReturnValue('90') };
    service = new ActivityLogsService(prisma as never, config as never);
  });

  it('records an activity entry without throwing on DB error', async () => {
    prisma.activityLog.create.mockRejectedValue(new Error('DB down'));

    await expect(
      service.record({
        userId: 'u1',
        action: 'AUTH_LOGIN',
        summary: 'User logged in',
      }),
    ).resolves.toBeUndefined();
  });

  it('lists paginated activity logs with metadata', async () => {
    prisma.activityLog.findMany.mockResolvedValue([{ id: 'a1', action: 'AUTH_LOGIN' }]);
    prisma.activityLog.count.mockResolvedValue(15);

    const result = await service.listActivityLogs({ page: 1, limit: 10 });

    expect(result.items).toHaveLength(1);
    expect(result.meta).toEqual({
      page: 1,
      limit: 10,
      total: 15,
      totalPages: 2,
    });
  });

  it('cleans up activity logs older than retention days', async () => {
    prisma.activityLog.deleteMany.mockResolvedValue({ count: 4 });

    const result = await service.cleanupOldLogs(30);

    expect(result.deletedCount).toBe(4);
    expect(result.retentionDays).toBe(30);
    expect(prisma.activityLog.deleteMany).toHaveBeenCalledTimes(1);
  });
});
