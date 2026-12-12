import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import type { PlaceVisibility } from '../../generated/prisma/client.js';

export interface PlaceAuthTarget {
  authorId: string;
  visibility: PlaceVisibility;
  shares?: { sharedWithId: string }[];
}

@Injectable()
export class PlacePolicy {
  /** Returns whether the actor can view the given place (public, owner, or shared recipient). */
  canView(place: PlaceAuthTarget, actor?: AuthenticatedUser): boolean {
    if (place.visibility === 'PUBLIC') {
      return true;
    }
    if (!actor) {
      return false;
    }
    if (actor.id === place.authorId) {
      return true;
    }
    return Boolean(place.shares?.some((share) => share.sharedWithId === actor.id));
  }

  /** Returns whether the actor can share or manage shares for the given place (author-only). */
  canShare(place: PlaceAuthTarget, actor?: AuthenticatedUser): boolean {
    return Boolean(actor && actor.id === place.authorId);
  }

  /** Returns whether the actor can edit the given place (owner or admin on PUBLIC places). */
  canEdit(place: PlaceAuthTarget, actor?: AuthenticatedUser): boolean {
    if (!actor) {
      return false;
    }
    if (actor.id === place.authorId) {
      return true;
    }
    return place.visibility === 'PUBLIC' && this.hasPermission(actor, 'cafe:update');
  }

  /** Returns whether the actor can delete the given place (owner or admin on PUBLIC places). */
  canDelete(place: PlaceAuthTarget, actor?: AuthenticatedUser): boolean {
    if (!actor) {
      return false;
    }
    if (actor.id === place.authorId) {
      return true;
    }
    return place.visibility === 'PUBLIC' && this.hasPermission(actor, 'cafe:delete');
  }

  /** Throws 404 when the actor cannot view the place (hides private place existence). */
  assertCanView(place: PlaceAuthTarget, actor?: AuthenticatedUser): void {
    if (!this.canView(place, actor)) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }
  }

  /** Throws 404 for invisible private places, or 403 when editing is forbidden. */
  assertCanEdit(place: PlaceAuthTarget, actor?: AuthenticatedUser): void {
    this.assertCanView(place, actor);
    if (!this.canEdit(place, actor)) {
      throw new ForbiddenException({
        code: 'PLACE_FORBIDDEN',
        message: 'You do not have permission to edit this place',
      });
    }
  }

  /** Throws 404 for invisible private places, or 403 when deleting is forbidden. */
  assertCanDelete(place: PlaceAuthTarget, actor?: AuthenticatedUser): void {
    this.assertCanView(place, actor);
    if (!this.canDelete(place, actor)) {
      throw new ForbiddenException({
        code: 'PLACE_FORBIDDEN',
        message: 'You do not have permission to delete this place',
      });
    }
  }

  /** Throws 404 for invisible private places, or 403 when sharing is forbidden (author-only). */
  assertCanShare(place: PlaceAuthTarget, actor?: AuthenticatedUser): void {
    this.assertCanView(place, actor);
    if (!this.canShare(place, actor)) {
      throw new ForbiddenException({
        code: 'PLACE_FORBIDDEN',
        message: 'Only the place author can manage shares for this place',
      });
    }
  }

  private hasPermission(actor: AuthenticatedUser, key: string): boolean {
    return actor.role.name === 'super-admin' || actor.permissions.includes(key);
  }
}
