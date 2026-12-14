import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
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
import { CreatePlanDto } from './dto/create-plan.dto.js';
import { UpdatePlanDto } from './dto/update-plan.dto.js';
import { PlansService } from './plans.service.js';

@Controller('plans')
export class PlansController {
  constructor(
    private readonly plansService: PlansService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  /** Lists active pricing plans for public/user plan comparison. */
  @Get()
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findActive(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const plans = await this.plansService.listActivePlans();
    return sendSuccess(plans, 'Plans fetched');
  }

  /** Lists all plans including inactive ones with user counts (admin). */
  @Get('all')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('user:read')
  async findAll(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    const plans = await this.plansService.listAllPlans();
    return sendSuccess(plans, 'All plans fetched');
  }

  /** Creates a new pricing plan (admin). */
  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('user:manage')
  async create(@Body() dto: CreatePlanDto, @CurrentUser() actor: AuthenticatedUser) {
    const plan = await this.plansService.createPlan(dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLAN_CREATED',
      targetType: 'Plan',
      targetId: plan.id,
      summary: `Created plan ${plan.name} (${plan.slug})`,
    });
    return sendSuccess(plan, 'Plan created');
  }

  /** Updates an existing pricing plan (admin). */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('user:manage')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePlanDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const plan = await this.plansService.updatePlan(id, dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLAN_UPDATED',
      targetType: 'Plan',
      targetId: id,
      summary: `Updated plan ${plan.name} (${plan.slug})`,
    });
    return sendSuccess(plan, 'Plan updated');
  }

  /** Deletes an unused non-default plan (admin). */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('user:manage')
  async remove(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.plansService.deletePlan(id);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLAN_DELETED',
      targetType: 'Plan',
      targetId: id,
      summary: `Deleted plan ${id}`,
    });
    return sendSuccess(result, 'Plan deleted');
  }
}
