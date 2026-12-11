import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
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
  role: {
    select: {
      id: true,
      name: true,
      label: true,
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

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
