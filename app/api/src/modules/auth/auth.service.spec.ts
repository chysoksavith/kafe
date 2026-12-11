import {
  ConflictException,
  InternalServerErrorException,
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
    },
    role: {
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
});
