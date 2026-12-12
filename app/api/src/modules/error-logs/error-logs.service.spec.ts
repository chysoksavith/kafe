import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorLogsService } from './error-logs.service.js';

function createMockPrisma() {
  return {
    errorLog: {
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
}

describe('ErrorLogsService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let telegram: { sendErrorAlert: ReturnType<typeof vi.fn> };
  let config: { get: ReturnType<typeof vi.fn> };
  let service: ErrorLogsService;

  beforeEach(() => {
    prisma = createMockPrisma();
    telegram = { sendErrorAlert: vi.fn().mockResolvedValue(true) };
    config = { get: vi.fn().mockReturnValue('30') };
    service = new ErrorLogsService(
      prisma as never,
      telegram as never,
      config as never,
    );
  });

  it('records an error and dispatches a Telegram alert', async () => {
    const now = new Date();
    prisma.errorLog.create.mockResolvedValue({
      id: 'err_1',
      source: 'WEB',
      level: 'ERROR',
      statusCode: null,
      method: null,
      path: '/admin',
      message: 'Boom',
      stack: null,
      createdAt: now,
    });
    prisma.errorLog.update.mockResolvedValue({});

    const created = await service.recordError({
      source: 'WEB',
      path: '/admin',
      message: 'Boom',
    });

    expect(created.id).toBe('err_1');
    expect(prisma.errorLog.create).toHaveBeenCalledTimes(1);
    expect(telegram.sendErrorAlert).toHaveBeenCalledTimes(1);
  });

  it('lists paginated error logs with totalPages metadata', async () => {
    prisma.errorLog.findMany.mockResolvedValue([{ id: 'err_1' }]);
    prisma.errorLog.count.mockResolvedValue(25);

    const result = await service.listErrorLogs({ page: 2, limit: 10 });

    expect(result.items).toHaveLength(1);
    expect(result.meta).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it('cleans up logs older than retention days', async () => {
    prisma.errorLog.deleteMany.mockResolvedValue({ count: 7 });

    const result = await service.cleanupOldLogs(14);

    expect(result.deletedCount).toBe(7);
    expect(result.retentionDays).toBe(14);
    expect(prisma.errorLog.deleteMany).toHaveBeenCalledTimes(1);
  });
});
