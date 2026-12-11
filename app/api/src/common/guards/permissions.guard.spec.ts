import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { vi } from 'vitest';
import { PermissionsGuard } from './permissions.guard.js';

function createContext(permissions?: string[]) {
  const request = permissions ? { user: { permissions } } : {};
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const reflectorMock = {
    getAllAndOverride: vi.fn(),
  };

  let guard: PermissionsGuard;

  beforeEach(() => {
    vi.clearAllMocks();
    guard = new PermissionsGuard(reflectorMock as unknown as Reflector);
  });

  it('allows access when no permissions are required', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(createContext(['cafe:read']))).toBe(true);
  });

  it('allows access when user has all required permissions', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(['role:read', 'role:manage']);
    expect(
      guard.canActivate(createContext(['cafe:read', 'role:read', 'role:manage'])),
    ).toBe(true);
  });

  it('throws ForbiddenException when user is missing a required permission', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(['role:manage']);
    expect(() => guard.canActivate(createContext(['role:read']))).toThrow(
      ForbiddenException,
    );
  });
});
