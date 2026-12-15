import { BadRequestException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  const prismaMock = {
    user: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
    },
    place: {
      count: vi.fn(),
    },
    plan: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  };

  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsersService(prismaMock as unknown as PrismaService);
  });

  it('listUsers applies search filter and pagination without passwordHash', async () => {
    const query = Object.assign(new ListUsersQueryDto(), {
      page: 2,
      limit: 10,
      search: 'alice',
    });
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', email: 'alice@example.com' }]);
    prismaMock.user.count.mockResolvedValue(15);

    const result = await service.listUsers(query);

    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: {
          OR: [
            { email: { contains: 'alice', mode: 'insensitive' } },
            { name: { contains: 'alice', mode: 'insensitive' } },
          ],
        },
      }),
    );
    expect(result).toEqual({
      items: [{ id: 'u1', email: 'alice@example.com' }],
      total: 15,
      page: 2,
      limit: 10,
    });
  });

  it('updateUserRole blocks demoting yourself if you are the last active admin', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      role: { name: 'admin' },
    });
    prismaMock.role.findUnique.mockResolvedValue({ id: 'role-user', name: 'user' });
    prismaMock.user.count.mockResolvedValue(1);

    await expect(
      service.updateUserRole('admin-1', { roleId: 'role-user' }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('updateUserRole updates role when allowed', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      role: { name: 'user' },
    });
    prismaMock.role.findUnique.mockResolvedValue({ id: 'role-mod', name: 'moderator' });
    prismaMock.user.update.mockResolvedValue({
      id: 'user-1',
      role: { id: 'role-mod', name: 'moderator', label: 'Moderator' },
    });

    const result = await service.updateUserRole(
      'user-1',
      { roleId: 'role-mod' },
      'admin-1',
    );

    expect(result.role.name).toBe('moderator');
  });

  it('updateUserRole throws NotFoundException when user or role is missing', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.role.findUnique.mockResolvedValue({ id: 'role-user', name: 'user' });

    await expect(
      service.updateUserRole('missing', { roleId: 'role-user' }, 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('updateUserStatus blocks disabling your own account', async () => {
    await expect(
      service.updateUserStatus('admin-1', { isActive: false }, 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('updateUserStatus updates isActive for another user', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'user-1' });
    prismaMock.user.update.mockResolvedValue({ id: 'user-1', isActive: false });

    const result = await service.updateUserStatus(
      'user-1',
      { isActive: false },
      'admin-1',
    );

    expect(result).toEqual({ id: 'user-1', isActive: false });
  });

  it('getMyUsage returns current usage with plan and custom overrides', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      customMaxPlaces: 25,
      customMaxAttachmentsPerPlace: null,
      plan: {
        slug: 'free',
        name: 'Free',
        maxPlaces: 100,
        maxAttachmentsPerPlace: 2,
      },
    });
    prismaMock.place.count.mockResolvedValue(7);

    const usage = await service.getMyUsage('user-1');

    expect(usage).toEqual({
      usedPlaces: 7,
      maxPlaces: 25,
      maxAttachmentsPerPlace: 2,
      planModeEnabled: true,
      plan: { slug: 'free', name: 'Free' },
    });
  });

  it('listPlans returns active plans', async () => {
    prismaMock.plan.findMany.mockResolvedValue([{ id: 'plan-free', slug: 'free', name: 'Free' }]);

    const plans = await service.listPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0]?.slug).toBe('free');
  });

  it('updateUserPlan assigns plan and custom quota overrides', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'user-1' });
    prismaMock.plan.findUnique.mockResolvedValue({ id: 'plan-pro', isActive: true });
    prismaMock.user.update.mockResolvedValue({
      id: 'user-1',
      plan: { id: 'plan-pro', name: 'Pro' },
      customMaxPlaces: 200,
    });

    const updated = await service.updateUserPlan('user-1', {
      planId: 'plan-pro',
      customMaxPlaces: 200,
    });

    expect(updated.plan?.name).toBe('Pro');
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1' },
        data: { planId: 'plan-pro', customMaxPlaces: 200 },
      }),
    );
  });
});
