import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UpdateUserPlanDto } from './dto/update-user-plan.dto.js';
import { UpdateUserRoleDto } from './dto/update-user-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  name: true,
  isActive: true,
  avatarUrl: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  customMaxPlaces: true,
  customMaxAttachmentsPerPlace: true,
  role: {
    select: {
      id: true,
      name: true,
      label: true,
    },
  },
  plan: {
    select: {
      id: true,
      slug: true,
      name: true,
      maxPlaces: true,
      maxAttachmentsPerPlace: true,
    },
  },
  _count: {
    select: {
      places: true,
    },
  },
} as const;

export interface UserUsageResponse {
  usedPlaces: number;
  maxPlaces: number | null;
  maxAttachmentsPerPlace: number;
  planModeEnabled: boolean;
  plan: {
    slug: string;
    name: string;
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly settingsService?: SettingsService,
  ) {}

  /** Returns the authenticated user's current place quota usage and active plan. */
  async getMyUsage(userId: string): Promise<UserUsageResponse> {
    const [user, usedPlaces, planModeEnabled] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          customMaxPlaces: true,
          customMaxAttachmentsPerPlace: true,
          plan: {
            select: {
              slug: true,
              name: true,
              maxPlaces: true,
              maxAttachmentsPerPlace: true,
            },
          },
        },
      }),
      this.prisma.place.count({ where: { authorId: userId } }),
      this.settingsService ? this.settingsService.isPlanModeEnabled() : Promise.resolve(true),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const plan =
      user.plan ??
      (await this.prisma.plan.findFirst({
        where: { isDefault: true, isActive: true },
        select: {
          slug: true,
          name: true,
          maxPlaces: true,
          maxAttachmentsPerPlace: true,
        },
      }));

    return {
      usedPlaces,
      maxPlaces: planModeEnabled ? (user.customMaxPlaces ?? (plan ? plan.maxPlaces : 100)) : null,
      maxAttachmentsPerPlace:
        user.customMaxAttachmentsPerPlace ?? (plan ? plan.maxAttachmentsPerPlace : 2),
      planModeEnabled,
      plan: {
        slug: plan?.slug ?? 'free',
        name: plan?.name ?? 'Free',
      },
    };
  }

  /** Lists all active pricing plans ordered by price. */
  async listPlans() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceCents: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        maxPlaces: true,
        maxAttachmentsPerPlace: true,
        priceCents: true,
        isDefault: true,
      },
    });
  }

  /** Updates a user's assigned plan and optional custom quota overrides. */
  async updateUserPlan(targetUserId: string, dto: UpdateUserPlanDto) {
    const [targetUser, targetPlan] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
      }),
      this.prisma.plan.findUnique({
        where: { id: dto.planId },
        select: { id: true, isActive: true },
      }),
    ]);

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }
    if (!targetPlan || !targetPlan.isActive) {
      throw new NotFoundException('Plan not found');
    }

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        planId: targetPlan.id,
        ...(dto.customMaxPlaces !== undefined ? { customMaxPlaces: dto.customMaxPlaces } : {}),
        ...(dto.customMaxAttachmentsPerPlace !== undefined
          ? { customMaxAttachmentsPerPlace: dto.customMaxAttachmentsPerPlace }
          : {}),
      },
      select: USER_PUBLIC_SELECT,
    });
  }

  /** Returns a paginated list of users filtered by search, roleId, and active status. */
  async listUsers(query: ListUsersQueryDto) {
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.roleId ? { roleId: query.roleId } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: USER_PUBLIC_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /** Updates a user's role while blocking demotion of the last active admin. */
  async updateUserRole(
    targetUserId: string,
    dto: UpdateUserRoleDto,
    actorUserId: string,
  ) {
    const [targetUser, targetRole] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, role: { select: { name: true } } },
      }),
      this.prisma.role.findUnique({
        where: { id: dto.roleId },
        select: { id: true, name: true },
      }),
    ]);

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }
    if (!targetRole) {
      throw new NotFoundException('Role not found');
    }

    if (
      targetUserId === actorUserId &&
      (targetUser.role.name === 'admin' || targetUser.role.name === 'super-admin') &&
      targetRole.name !== targetUser.role.name
    ) {
      const activeAdmins = await this.prisma.user.count({
        where: { isActive: true, role: { name: targetUser.role.name } },
      });
      if (activeAdmins <= 1) {
        throw new BadRequestException(
          `Cannot demote the last active ${targetUser.role.name}`,
        );
      }
    }

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { roleId: targetRole.id },
      select: USER_PUBLIC_SELECT,
    });
  }

  /** Enables or disables a user account while blocking self-disable. */
  async updateUserStatus(
    targetUserId: string,
    dto: UpdateUserStatusDto,
    actorUserId: string,
  ) {
    if (targetUserId === actorUserId && !dto.isActive) {
      throw new BadRequestException('Cannot disable your own account');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { isActive: dto.isActive },
      select: USER_PUBLIC_SELECT,
    });
  }
}
