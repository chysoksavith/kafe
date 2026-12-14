import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryCacheService } from '../cache/in-memory-cache.service.js';
import { SettingsService } from './settings.service.js';

function createMockPrisma() {
  return {
    appSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  };
}

describe('SettingsService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: SettingsService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new SettingsService(prisma as never, new InMemoryCacheService());
  });

  it('defaults planModeEnabled to true when not configured and caches the result', async () => {
    prisma.appSetting.findUnique.mockResolvedValue(null);

    expect(await service.getPublicSettings()).toEqual({ planModeEnabled: true });
    expect(await service.getPublicSettings()).toEqual({ planModeEnabled: true });
    expect(prisma.appSetting.findUnique).toHaveBeenCalledTimes(1);
  });

  it('persists planModeEnabled updates and invalidates cache', async () => {
    prisma.appSetting.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ value: false });
    prisma.appSetting.upsert.mockResolvedValue({ key: 'planModeEnabled', value: false });

    expect(await service.isPlanModeEnabled()).toBe(true);

    const updated = await service.updateSettings({ planModeEnabled: false });
    expect(updated).toEqual({ planModeEnabled: false });
    expect(prisma.appSetting.upsert).toHaveBeenCalledWith({
      where: { key: 'planModeEnabled' },
      update: { value: false },
      create: { key: 'planModeEnabled', value: false },
    });
  });
});
