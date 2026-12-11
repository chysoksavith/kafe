import type { Request } from 'express';

export interface AuthRoleSummary {
  id: string;
  name: string;
  label: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  role: AuthRoleSummary;
  permissions: string[];
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

export const AUTH_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  isActive: true,
  role: {
    select: {
      id: true,
      name: true,
      label: true,
      permissions: {
        select: {
          permission: {
            select: {
              key: true,
            },
          },
        },
      },
    },
  },
} as const;

export function mapPermissions(
  rolePermissions: ReadonlyArray<{ permission: { key: string } }>,
): string[] {
  return rolePermissions.map((rp) => rp.permission.key);
}
