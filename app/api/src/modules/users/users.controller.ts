import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendList, sendSuccess } from '../../common/utils/api-response.js';
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UpdateUserPlanDto } from './dto/update-user-plan.dto.js';
import { UpdateUserRoleDto } from './dto/update-user-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  /** Returns the authenticated user's place quota usage and plan details. */
  @Get('me/usage')
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async getMyUsage(@CurrentUser() actor: AuthenticatedUser) {
    const usage = await this.usersService.getMyUsage(actor.id);
    return sendSuccess(usage, 'Usage fetched');
  }

  /** Lists all active pricing plans for admin user assignment. */
  @Get('plans')
  @RequirePermissions('user:read')
  async listPlans() {
    const plans = await this.usersService.listPlans();
    return sendSuccess(plans, 'Plans fetched');
  }

  /** Lists paginated users with optional email or name search. */
  @Get()
  @RequirePermissions('user:read')
  async findAll(@Query() query: ListUsersQueryDto) {
    const result = await this.usersService.listUsers(query);
    return sendList(
      result.items,
      result.total,
      result.page,
      result.limit,
      'Users fetched',
    );
  }

  /** Assigns a new role to the specified user. */
  @Patch(':id/role')
  @RequirePermissions('user:manage')
  async updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const user = await this.usersService.updateUserRole(id, dto, actor.id);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'USER_ROLE_UPDATED',
      targetType: 'User',
      targetId: id,
      summary: `Updated role for ${user.email} to ${user.role.label}`,
    });
    return sendSuccess(user, 'User role updated');
  }

  /** Assigns a new plan and optional custom quota overrides to the specified user. */
  @Patch(':id/plan')
  @RequirePermissions('user:manage')
  async updatePlan(
    @Param('id') id: string,
    @Body() dto: UpdateUserPlanDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const user = await this.usersService.updateUserPlan(id, dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'USER_PLAN_UPDATED',
      targetType: 'User',
      targetId: id,
      summary: `Updated plan for ${user.email} to ${user.plan?.name ?? 'Default'}`,
    });
    return sendSuccess(user, 'User plan updated');
  }

  /** Updates the active status (ban/unban) of the specified user. */
  @Patch(':id/status')
  @RequirePermissions('user:manage')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const user = await this.usersService.updateUserStatus(id, dto, actor.id);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'USER_STATUS_UPDATED',
      targetType: 'User',
      targetId: id,
      summary: `${user.isActive ? 'Activated' : 'Disabled'} user ${user.email}`,
    });
    return sendSuccess(user, 'User status updated');
  }
}
