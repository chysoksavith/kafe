import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { PlacePolicy } from './place.policy.js';

const makeUser = (
  id: string,
  roleName = 'user',
  permissions: string[] = ['cafe:read', 'cafe:create'],
): AuthenticatedUser => ({
  id,
  email: `${id}@example.com`,
  name: id,
  isActive: true,
  role: { id: `role-${roleName}`, name: roleName, label: roleName },
  permissions,
});

describe('PlacePolicy', () => {
  const policy = new PlacePolicy();
  const owner = makeUser('owner-1');
  const other = makeUser('other-2');
  const admin = makeUser('admin-3', 'admin', ['cafe:read', 'cafe:update', 'cafe:delete']);
  const superAdmin = makeUser('super-4', 'super-admin', []);

  const publicPlace = { authorId: 'owner-1', visibility: 'PUBLIC' as const };
  const privatePlace = { authorId: 'owner-1', visibility: 'PRIVATE' as const };

  it('allows anyone to view PUBLIC places, and only owner to view PRIVATE places', () => {
    expect(policy.canView(publicPlace, undefined)).toBe(true);
    expect(policy.canView(publicPlace, other)).toBe(true);
    expect(policy.canView(privatePlace, undefined)).toBe(false);
    expect(policy.canView(privatePlace, other)).toBe(false);
    expect(policy.canView(privatePlace, admin)).toBe(false);
    expect(policy.canView(privatePlace, superAdmin)).toBe(false);
    expect(policy.canView(privatePlace, owner)).toBe(true);
  });

  it('throws 404 NotFoundException when unauthorized actor tries to view/edit/delete a PRIVATE place', () => {
    expect(() => policy.assertCanView(privatePlace, undefined)).toThrow(NotFoundException);
    expect(() => policy.assertCanView(privatePlace, other)).toThrow(NotFoundException);
    expect(() => policy.assertCanEdit(privatePlace, admin)).toThrow(NotFoundException);
    expect(() => policy.assertCanDelete(privatePlace, superAdmin)).toThrow(NotFoundException);
  });

  it('allows owner to edit/delete both PUBLIC and PRIVATE places', () => {
    expect(policy.canEdit(publicPlace, owner)).toBe(true);
    expect(policy.canEdit(privatePlace, owner)).toBe(true);
    expect(policy.canDelete(publicPlace, owner)).toBe(true);
    expect(policy.canDelete(privatePlace, owner)).toBe(true);
  });

  it('allows admin with cafe:update/cafe:delete to edit/delete PUBLIC places only', () => {
    expect(policy.canEdit(publicPlace, admin)).toBe(true);
    expect(policy.canDelete(publicPlace, admin)).toBe(true);
    expect(policy.canEdit(privatePlace, admin)).toBe(false);
    expect(policy.canDelete(privatePlace, admin)).toBe(false);
  });

  it('throws 403 ForbiddenException when another user tries to edit/delete a PUBLIC place', () => {
    expect(() => policy.assertCanEdit(publicPlace, other)).toThrow(ForbiddenException);
    expect(() => policy.assertCanDelete(publicPlace, other)).toThrow(ForbiddenException);
  });
});
