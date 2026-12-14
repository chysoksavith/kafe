import {
  Body,
  Controller,
  Get,
  Patch,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  /** Returns public feature flags such as whether plan & quota mode is enabled. */
  @Get('public')
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async getPublic(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const settings = await this.settingsService.getPublicSettings();
    return sendSuccess(settings, 'Public settings fetched');
  }

  /** Updates application feature settings (admin). */
  @Patch()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('user:manage')
  async update(@Body() dto: UpdateSettingsDto, @CurrentUser() actor: AuthenticatedUser) {
    const settings = await this.settingsService.updateSettings(dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'SETTINGS_UPDATED',
      targetType: 'AppSetting',
      targetId: 'planModeEnabled',
      summary: `Updated planModeEnabled to ${settings.planModeEnabled}`,
    });
    return sendSuccess(settings, 'Settings updated');
  }
}
