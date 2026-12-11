import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function createContext(authorization?: string) {
  const request: Record<string, unknown> = {
    headers: authorization ? { authorization } : {},
  };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('JwtAuthGuard', () => {
  const jwtServiceMock = {
    verifyAsync: vi.fn(),
  };
  const prismaMock = {
    user: {
      findUnique: vi.fn(),
    },
  };

  let guard: JwtAuthGuard;

  beforeEach(() => {
    vi.clearAllMocks();
    guard = new JwtAuthGuard(
      jwtServiceMock as unknown as JwtService,
      prismaMock as unknown as PrismaService,
    );
  });

  it('attaches authenticated user with permissions when token and user are valid', async () => {
    jwtServiceMock.verifyAsync.mockResolvedValue({
      sub: 'user-1',
      email: 'alice@example.com',
    });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      isActive: true,
      role: {
        id: 'role-user',
        name: 'user',
        label: 'Public User',
        permissions: [{ permission: { key: 'cafe:read' } }],
      },
    });

    const { context, request } = createContext('Bearer valid-token');
    const allowed = await guard.canActivate(context);

    expect(allowed).toBe(true);
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      isActive: true,
      role: { id: 'role-user', name: 'user', label: 'Public User' },
      permissions: ['cafe:read'],
    });
  });

  it('throws UnauthorizedException when Authorization header is missing', async () => {
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when token verification fails', async () => {
    jwtServiceMock.verifyAsync.mockRejectedValue(new Error('invalid token'));
    const { context } = createContext('Bearer bad-token');

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when user no longer exists', async () => {
    jwtServiceMock.verifyAsync.mockResolvedValue({
      sub: 'missing-user',
      email: 'alice@example.com',
    });
    prismaMock.user.findUnique.mockResolvedValue(null);
    const { context } = createContext('Bearer valid-token');

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws ForbiddenException when user is disabled', async () => {
    jwtServiceMock.verifyAsync.mockResolvedValue({
      sub: 'user-1',
      email: 'alice@example.com',
    });
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      isActive: false,
      role: {
        id: 'role-user',
        name: 'user',
        label: 'Public User',
        permissions: [],
      },
    });
    const { context } = createContext('Bearer valid-token');

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
