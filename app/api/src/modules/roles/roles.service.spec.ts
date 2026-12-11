import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { RolesService } from './roles.service.js';

describe('RolesService', () => {
  const txMock = {
    role: {
      updateMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    rolePermission: {
      deleteMany: vi.fn(),
    },
  };

  const prismaMock = {
    permission: {
      findMany: vi.fn(),
    },
    role: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) =>
      cb(txMock),
    ),
  };

  let service: RolesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RolesService(prismaMock as unknown as PrismaService);
  });

  it('listPermissionsGrouped groups permissions by group', async () => {
    prismaMock.permission.findMany.mockResolvedValue([
      { id: 'p1', key: 'cafe:create', group: 'cafes', description: 'Create' },
      { id: 'p2', key: 'cafe:read', group: 'cafes', description: 'Read' },
      { id: 'p3', key: 'role:read', group: 'roles', description: 'Read roles' },
    ]);

    const result = await service.listPermissionsGrouped();

    expect(result).toEqual([
      {
        group: 'cafes',
        permissions: [
          { id: 'p1', key: 'cafe:create', group: 'cafes', description: 'Create' },
          { id: 'p2', key: 'cafe:read', group: 'cafes', description: 'Read' },
        ],
      },
      {
        group: 'roles',
        permissions: [
          { id: 'p3', key: 'role:read', group: 'roles', description: 'Read roles' },
        ],
      },
    ]);
  });

  it('listRoles returns formatted roles with flattened permissions', async () => {
    prismaMock.role.findMany.mockResolvedValue([
      {
        id: 'r1',
        name: 'admin',
        label: 'Administrator',
        description: null,
        isSystem: true,
        isDefault: false,
        createdAt: new Date('2026-12-11T00:00:00Z'),
        updatedAt: new Date('2026-12-11T00:00:00Z'),
        _count: { users: 1 },
        permissions: [
          { permission: { id: 'p1', key: 'role:read', group: 'roles', description: null } },
        ],
      },
    ]);

    const result = await service.listRoles();

    expect(result[0]?.permissions).toEqual([
      { id: 'p1', key: 'role:read', group: 'roles', description: null },
    ]);
    expect(result[0]?._count).toEqual({ users: 1 });
  });

  it('createRole creates role, unsets prior default, and formats permissions', async () => {
    prismaMock.role.findUnique.mockResolvedValue(null);
    prismaMock.permission.findMany.mockResolvedValue([{ id: 'p1' }]);
    txMock.role.create.mockResolvedValue({
      id: 'r2',
      name: 'moderator',
      label: 'Moderator',
      description: 'Mod role',
      isSystem: false,
      isDefault: true,
      createdAt: new Date('2026-12-11T00:00:00Z'),
      updatedAt: new Date('2026-12-11T00:00:00Z'),
      _count: { users: 0 },
      permissions: [
        { permission: { id: 'p1', key: 'cafe:read', group: 'cafes', description: null } },
      ],
    });

    const result = await service.createRole({
      name: '  Moderator ',
      label: 'Moderator',
      description: 'Mod role',
      isDefault: true,
      permissionIds: ['p1', 'p1'],
    });

    expect(txMock.role.updateMany).toHaveBeenCalledWith({
      where: { isDefault: true },
      data: { isDefault: false },
    });
    expect(result.name).toBe('moderator');
    expect(result.permissions).toHaveLength(1);
  });

  it('createRole throws ConflictException on duplicate name', async () => {
    prismaMock.role.findUnique.mockResolvedValue({ id: 'r1' });

    await expect(
      service.createRole({ name: 'admin', label: 'Admin' }),
    ).rejects.toThrow(ConflictException);
  });

  it('createRole throws BadRequestException on unknown permissionIds', async () => {
    prismaMock.role.findUnique.mockResolvedValue(null);
    prismaMock.permission.findMany.mockResolvedValue([{ id: 'p1' }]);

    await expect(
      service.createRole({
        name: 'editor',
        label: 'Editor',
        permissionIds: ['p1', 'missing-perm'],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('updateRole replaces permissions in transaction and unsets other defaults', async () => {
    prismaMock.role.findUnique.mockResolvedValue({ id: 'r2' });
    prismaMock.permission.findMany.mockResolvedValue([{ id: 'p2' }]);
    txMock.role.update.mockResolvedValue({
      id: 'r2',
      name: 'moderator',
      label: 'Lead Mod',
      description: null,
      isSystem: false,
      isDefault: true,
      createdAt: new Date('2026-12-11T00:00:00Z'),
      updatedAt: new Date('2026-12-11T00:00:00Z'),
      _count: { users: 0 },
      permissions: [
        { permission: { id: 'p2', key: 'cafe:update', group: 'cafes', description: null } },
      ],
    });

    const result = await service.updateRole('r2', {
      label: 'Lead Mod',
      isDefault: true,
      permissionIds: ['p2'],
    });

    expect(txMock.role.updateMany).toHaveBeenCalledWith({
      where: { isDefault: true, NOT: { id: 'r2' } },
      data: { isDefault: false },
    });
    expect(txMock.rolePermission.deleteMany).toHaveBeenCalledWith({
      where: { roleId: 'r2' },
    });
    expect(result.label).toBe('Lead Mod');
  });

  it('updateRole throws NotFoundException when role is missing', async () => {
    prismaMock.role.findUnique.mockResolvedValue(null);

    await expect(service.updateRole('missing', { label: 'X' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deleteRole rejects system roles and roles with assigned users', async () => {
    prismaMock.role.findUnique.mockResolvedValueOnce({
      id: 'r1',
      isSystem: true,
      _count: { users: 0 },
    });
    await expect(service.deleteRole('r1')).rejects.toThrow(BadRequestException);

    prismaMock.role.findUnique.mockResolvedValueOnce({
      id: 'r2',
      isSystem: false,
      _count: { users: 2 },
    });
    await expect(service.deleteRole('r2')).rejects.toThrow(ConflictException);
  });

  it('deleteRole deletes custom role with zero users', async () => {
    prismaMock.role.findUnique.mockResolvedValue({
      id: 'r2',
      isSystem: false,
      _count: { users: 0 },
    });
    prismaMock.role.delete.mockResolvedValue({ id: 'r2' });

    await expect(service.deleteRole('r2')).resolves.toEqual({ id: 'r2' });
    expect(prismaMock.role.delete).toHaveBeenCalledWith({ where: { id: 'r2' } });
  });
});
