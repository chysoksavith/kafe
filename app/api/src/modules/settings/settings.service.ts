import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CACHE_SERVICE, type CacheService } from '../cache/cache.interface.js';
import type { UpdateSettingsDto } from './dto/update-settings.dto.js';

export interface PublicSettings {
  planModeEnabled: boolean;
}

const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_KEY_PUBLIC_SETTINGS = 'settings:public';
const KEY_PLAN_MODE_ENABLED = 'planModeEnabled';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_SERVICE) private readonly cache: CacheService,
  ) {}

  /** Returns public feature flags (cached via CACHE_SERVICE), defaulting planModeEnabled to true. */
  async getPublicSettings(): Promise<PublicSettings> {
    const cached = await this.cache.get<PublicSettings>(CACHE_KEY_PUBLIC_SETTINGS);
    if (cached) {
      return cached;
    }

    const row = await this.prisma.appSetting.findUnique({
      where: { key: KEY_PLAN_MODE_ENABLED },
      select: { value: true },
    });

    const settings: PublicSettings = {
      planModeEnabled: typeof row?.value === 'boolean' ? row.value : true,
    };

    await this.cache.set(CACHE_KEY_PUBLIC_SETTINGS, settings, SETTINGS_CACHE_TTL_MS);
    return settings;
  }

  /** Convenience helper returning whether plan & quota mode is currently enabled. */
  async isPlanModeEnabled(): Promise<boolean> {
    const settings = await this.getPublicSettings();
    return settings.planModeEnabled;
  }

  /** Updates public feature settings and invalidates the settings cache. */
  async updateSettings(dto: UpdateSettingsDto): Promise<PublicSettings> {
    if (dto.planModeEnabled !== undefined) {
      await this.prisma.appSetting.upsert({
        where: { key: KEY_PLAN_MODE_ENABLED },
        update: { value: dto.planModeEnabled },
        create: { key: KEY_PLAN_MODE_ENABLED, value: dto.planModeEnabled },
      });
    }

    await this.cache.del(CACHE_KEY_PUBLIC_SETTINGS);
    return this.getPublicSettings();
  }
}
