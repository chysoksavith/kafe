import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import argon2 from 'argon2';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let authService: AuthService;
  const prismaMock = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    role: {
      findFirst: vi.fn(),
    },
    plan: {
      findFirst: vi.fn(),
    },
  };
  const jwtServiceMock = {
    signAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtServiceMock },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('normalizes email, hashes password, assigns default role, and returns token + user', async () => {
      const createdUser = {
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        isActive: true,
        avatarUrl: null,
        createdAt: new Date('2026-12-11T00:00:00Z'),
        role: { id: 'role-user', name: 'user', label: 'Public User' },
      };

      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.role.findFirst.mockResolvedValue({ id: 'role-user' });
      prismaMock.user.create.mockResolvedValue(createdUser);
      jwtServiceMock.signAsync.mockResolvedValue('signed-jwt-token');

      const result = await authService.register({
        name: '  Alice  ',
        email: '  Alice@Example.COM ',
        password: 'password123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'alice@example.com' },
        select: { id: true },
      });
      expect(prismaMock.role.findFirst).toHaveBeenCalledWith({
        where: { isDefault: true },
        select: { id: true },
      });

      const createCall = prismaMock.user.create.mock.calls[0]?.[0];
      expect(createCall.data.email).toBe('alice@example.com');
      expect(createCall.data.name).toBe('Alice');
      expect(createCall.data.roleId).toBe('role-user');
      expect(createCall.data.passwordHash).not.toBe('password123');
      expect(await argon2.verify(createCall.data.passwordHash, 'password123')).toBe(
        true,
      );
      expect(createCall.select).not.toHaveProperty('passwordHash');

      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'alice@example.com',
      });
      expect(result).toEqual({
        accessToken: 'signed-jwt-token',
        user: createdUser,
      });
    });

    it('throws ConflictException when email is already registered', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      await expect(
        authService.register({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);

      expect(prismaMock.role.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.user.create).not.toHaveBeenCalled();
    });

    it('throws InternalServerErrorException when no default role exists', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.role.findFirst.mockResolvedValue(null);

      await expect(
        authService.register({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(InternalServerErrorException);

      expect(prismaMock.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('verifies credentials, updates lastLoginAt, and returns token + user with permissions', async () => {
      const passwordHash = await argon2.hash('password123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        isActive: true,
        passwordHash,
        role: {
          id: 'role-user',
          name: 'user',
          label: 'Public User',
          permissions: [
            { permission: { key: 'cafe:read' } },
            { permission: { key: 'cafe:create' } },
          ],
        },
      });
      prismaMock.user.update.mockResolvedValue({});
      jwtServiceMock.signAsync.mockResolvedValue('login-jwt-token');

      const result = await authService.login({
        email: '  Alice@Example.COM ',
        password: 'password123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { email: 'alice@example.com' },
        }),
      );
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { lastLoginAt: expect.any(Date) },
      });
      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'alice@example.com',
      });
      expect(result).toEqual({
        accessToken: 'login-jwt-token',
        user: {
          id: 'user-1',
          email: 'alice@example.com',
          name: 'Alice',
          role: { id: 'role-user', name: 'user', label: 'Public User' },
          permissions: ['cafe:read', 'cafe:create'],
        },
      });
    });

    it('signs a 1d token when rememberMe is false', async () => {
      const passwordHash = await argon2.hash('password123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        isActive: true,
        passwordHash,
        role: {
          id: 'role-user',
          name: 'user',
          label: 'Public User',
          permissions: [],
        },
      });
      prismaMock.user.update.mockResolvedValue({});
      jwtServiceMock.signAsync.mockResolvedValue('short-jwt-token');

      await authService.login({
        email: 'alice@example.com',
        password: 'password123',
        rememberMe: false,
      });

      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'alice@example.com' },
        { expiresIn: '1d' },
      );
    });

    it('throws UnauthorizedException when user is not found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'missing@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is invalid', async () => {
      const passwordHash = await argon2.hash('password123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        isActive: true,
        passwordHash,
        role: { id: 'role-user', name: 'user', label: 'Public User', permissions: [] },
      });

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException when account is disabled', async () => {
      const passwordHash = await argon2.hash('password123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        isActive: false,
        passwordHash,
        role: { id: 'role-user', name: 'user', label: 'Public User', permissions: [] },
      });

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });
  });
});
