import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import type { PlaceVisibility, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { STORAGE_SERVICE, type StorageService } from '../storage/storage.interface.js';
import type { CreatePlaceDto } from './dto/create-place.dto.js';
import type { ListPlacesQueryDto } from './dto/list-places-query.dto.js';
import type { ReorderPlaceAttachmentsDto } from './dto/reorder-place-attachments.dto.js';
import type { SharePlaceDto } from './dto/share-place.dto.js';
import type { UpdatePlaceDto } from './dto/update-place.dto.js';
import { PlacePolicy } from './place.policy.js';
import { normalizePlaceTags } from './place-tags.js';

const PLACE_SELECT = {
  id: true,
  name: true,
  neighborhood: true,
  notes: true,
  lat: true,
  lng: true,
  visibility: true,
  tags: true,
  categoryId: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: {
      id: true,
      slug: true,
    },
  },
  author: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' },
    select: {
      sortOrder: true,
      altText: true,
      attachment: {
        select: {
          id: true,
          storageKey: true,
          width: true,
          height: true,
        },
      },
    },
  },
} as const;

export type PlaceRecord = Prisma.PlaceGetPayload<{ select: typeof PLACE_SELECT }> & {
  saves?: { placeId: string }[];
  shares?: { sharedWithId: string }[];
};

export interface PlaceImageItem {
  attachmentId: string;
  url: string;
  width: number;
  height: number;
  sortOrder: number;
  altText: string | null;
}

export interface PlaceResponse {
  id: string;
  name: string;
  neighborhood: string;
  notes: string;
  coordinates: [number, number];
  visibility: PlaceVisibility;
  tags: string[];
  categoryId: string;
  categorySlug: string;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  images: PlaceImageItem[];
  saved: boolean;
  isOwner: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
  distanceKm?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlaceShareItem {
  id: string;
  sharedWith: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
  createdAt: string;
}

export interface ListPlacesResult {
  items: PlaceResponse[];
  nextCursor: string | null;
}

const DEFAULT_LIMIT = 50;

@Injectable()
export class PlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PlacePolicy,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    @Optional() private readonly settingsService?: SettingsService,
  ) {}

  /** Lists visible places filtered by viewport bbox, search, category, or nearby radius. */
  async listPlaces(
    query: ListPlacesQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<ListPlacesResult> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const andFilters: Prisma.PlaceWhereInput[] = [];

    if (actor) {
      andFilters.push({
        OR: [
          { visibility: 'PUBLIC' },
          { authorId: actor.id },
          { shares: { some: { sharedWithId: actor.id } } },
        ],
      });
    } else {
      andFilters.push({ visibility: 'PUBLIC' });
    }

    const categorySlug = query.categorySlug?.trim().toLowerCase();
    if (categorySlug) {
      andFilters.push({ category: { slug: categorySlug } });
    }

    if (query.tags) {
      const requestedTags = Array.from(
        new Set(
          query.tags
            .split(',')
            .map((tag) => tag.trim().toLowerCase())
            .filter(Boolean),
        ),
      );
      if (requestedTags.length > 0) {
        const validTags = normalizePlaceTags(requestedTags);
        if (validTags.length !== requestedTags.length) {
          return { items: [], nextCursor: null };
        }
        andFilters.push({ tags: { hasEvery: validTags } });
      }
    }

    const search = query.search?.trim();
    if (search) {
      andFilters.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { neighborhood: { contains: search, mode: 'insensitive' } },
          { notes: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (query.bbox) {
      const [minLng, minLat, maxLng, maxLat] = this.parseBbox(query.bbox);
      andFilters.push({
        lat: { gte: minLat, lte: maxLat },
        lng: { gte: minLng, lte: maxLng },
      });
    }

    if (query.filter === 'saved') {
      if (!actor) {
        throw new UnauthorizedException({
          code: 'AUTH_REQUIRED',
          message: 'Authentication required to view saved places',
        });
      }
      andFilters.push({ saves: { some: { userId: actor.id } } });
    }

    if (query.filter === 'mine') {
      if (!actor) {
        throw new UnauthorizedException({
          code: 'AUTH_REQUIRED',
          message: 'Authentication required to view your pins',
        });
      }
      andFilters.push({ authorId: actor.id });
    }

    if (query.filter === 'public') {
      andFilters.push({
        visibility: 'PUBLIC',
        ...(actor ? { authorId: { not: actor.id } } : {}),
      });
    }

    if (query.filter === 'shared') {
      if (!actor) {
        throw new UnauthorizedException({
          code: 'AUTH_REQUIRED',
          message: 'Authentication required to view shared pins',
        });
      }
      andFilters.push({ shares: { some: { sharedWithId: actor.id } } });
    }

    if (query.filter === 'nearby') {
      if (query.lat === undefined || query.lng === undefined || query.radiusKm === undefined) {
        throw new BadRequestException({
          code: 'INVALID_FILTER_COMBINATION',
          message: 'Nearby filter requires lat, lng, and radiusKm',
        });
      }

      const latDelta = query.radiusKm / 111;
      const cosLat = Math.max(Math.cos((query.lat * Math.PI) / 180), 0.01);
      const lngDelta = query.radiusKm / (111 * cosLat);
      andFilters.push({
        lat: { gte: Math.max(-90, query.lat - latDelta), lte: Math.min(90, query.lat + latDelta) },
        lng: {
          gte: Math.max(-180, query.lng - lngDelta),
          lte: Math.min(180, query.lng + lngDelta),
        },
      });

      const candidateRows = await this.prisma.place.findMany({
        where: { AND: andFilters },
        select: this.buildPlaceSelect(actor?.id),
        orderBy: [{ createdAt: 'desc' }],
        take: 500,
      });

      const nearbyEntries = candidateRows
        .map((place) => ({
          place,
          distanceKm: this.calculateDistanceKm(query.lat!, query.lng!, place.lat, place.lng),
        }))
        .filter((entry) => entry.distanceKm <= query.radiusKm!)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, limit);

      return {
        items: nearbyEntries.map(({ place, distanceKm }) =>
          this.serializePlace(place, actor, Math.round(distanceKm * 100) / 100),
        ),
        nextCursor: null,
      };
    }

    const rows = await this.prisma.place.findMany({
      where: { AND: andFilters },
      select: this.buildPlaceSelect(actor?.id),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? (sliced[sliced.length - 1]?.id ?? null) : null;

    return {
      items: sliced.map((place) => this.serializePlace(place, actor)),
      nextCursor,
    };
  }

  /** Fetches a single place by ID after verifying visibility via PlacePolicy. */
  async getPlaceById(id: string, actor?: AuthenticatedUser): Promise<PlaceResponse> {
    const place = await this.prisma.place.findUnique({
      where: { id },
      select: this.buildPlaceSelect(actor?.id),
    });

    if (!place) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanView(place, actor);
    return this.serializePlace(place, actor);
  }

  /** Creates a new place pin for the authenticated user within their plan quota. */
  async createPlace(dto: CreatePlaceDto, actor: AuthenticatedUser): Promise<PlaceResponse> {
    await this.assertValidCategory(dto.categoryId);

    const place = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${actor.id} FOR UPDATE`;

      const user = await tx.user.findUnique({
        where: { id: actor.id },
        select: {
          customMaxPlaces: true,
          customMaxAttachmentsPerPlace: true,
          plan: {
            select: { slug: true, name: true, maxPlaces: true, maxAttachmentsPerPlace: true },
          },
        },
      });

      const plan =
        user?.plan ??
        (await tx.plan.findFirst({
          where: { isDefault: true, isActive: true },
          select: { slug: true, name: true, maxPlaces: true, maxAttachmentsPerPlace: true },
        }));

      const maxPlaces = user?.customMaxPlaces ?? (plan ? plan.maxPlaces : 100);
      const maxAttachments =
        user?.customMaxAttachmentsPerPlace ?? (plan ? plan.maxAttachmentsPerPlace : 2);

      const planModeEnabled = this.settingsService
        ? await this.settingsService.isPlanModeEnabled()
        : true;

      if (planModeEnabled && maxPlaces !== null) {
        const usedPlaces = await tx.place.count({
          where: { authorId: actor.id },
        });
        if (usedPlaces >= maxPlaces) {
          throw new ForbiddenException({
            code: 'PLACE_LIMIT_REACHED',
            message: `You have reached your plan limit of ${maxPlaces} places.`,
            details: {
              used: usedPlaces,
              limit: maxPlaces,
              plan: plan?.slug ?? 'free',
            },
          });
        }
      }

      const attachmentIds = [...new Set(dto.attachmentIds ?? [])];
      if (planModeEnabled && attachmentIds.length > maxAttachments) {
        throw new ForbiddenException({
          code: 'ATTACHMENT_LIMIT_REACHED',
          message: `You can attach up to ${maxAttachments} images per place on your plan.`,
          details: {
            used: attachmentIds.length,
            limit: maxAttachments,
            plan: plan?.slug ?? 'free',
          },
        });
      }

      if (attachmentIds.length > 0) {
        const validCount = await tx.attachment.count({
          where: {
            id: { in: attachmentIds },
            uploadedById: actor.id,
            placeImages: { none: {} },
          },
        });
        if (validCount !== attachmentIds.length) {
          throw new BadRequestException({
            code: 'INVALID_ATTACHMENT',
            message: 'One or more attachments are invalid, already attached, or not owned by you',
          });
        }
      }

      return tx.place.create({
        data: {
          name: dto.name.trim(),
          neighborhood: dto.neighborhood?.trim() ?? '',
          notes: dto.notes?.trim() ?? '',
          lat: dto.lat,
          lng: dto.lng,
          visibility: dto.visibility ?? 'PUBLIC',
          tags: normalizePlaceTags(dto.tags),
          categoryId: dto.categoryId,
          authorId: actor.id,
          ...(attachmentIds.length > 0
            ? {
                images: {
                  create: attachmentIds.map((attachmentId, index) => ({
                    attachmentId,
                    sortOrder: index,
                  })),
                },
              }
            : {}),
        },
        select: this.buildPlaceSelect(actor.id),
      });
    });

    return this.serializePlace(place, actor);
  }

  /** Updates an existing place pin after verifying edit permission via PlacePolicy. */
  async updatePlace(
    id: string,
    dto: UpdatePlaceDto,
    actor: AuthenticatedUser,
  ): Promise<PlaceResponse> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanEdit(existing, actor);

    if (dto.categoryId !== undefined) {
      await this.assertValidCategory(dto.categoryId);
    }

    const addIds = [...new Set(dto.addAttachmentIds ?? [])];
    const removeIds = [...new Set(dto.removeAttachmentIds ?? [])];
    const hasImageChanges = addIds.length > 0 || removeIds.length > 0;

    if (!hasImageChanges) {
      const updated = await this.prisma.place.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.neighborhood !== undefined ? { neighborhood: dto.neighborhood.trim() } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
          ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
          ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
          ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
          ...(dto.tags !== undefined ? { tags: normalizePlaceTags(dto.tags) } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        },
        select: this.buildPlaceSelect(actor.id),
      });

      return this.serializePlace(updated, actor);
    }

    const { updated, orphanKeys } = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "Place" WHERE id = ${id} FOR UPDATE`;

      const keysToDelete: string[] = [];

      if (removeIds.length > 0) {
        await tx.placeImage.deleteMany({
          where: { placeId: id, attachmentId: { in: removeIds } },
        });

        const orphaned = await tx.attachment.findMany({
          where: { id: { in: removeIds }, placeImages: { none: {} } },
          select: { id: true, storageKey: true },
        });
        if (orphaned.length > 0) {
          await tx.attachment.deleteMany({
            where: { id: { in: orphaned.map((item) => item.id) } },
          });
          keysToDelete.push(...orphaned.map((item) => item.storageKey));
        }
      }

      if (addIds.length > 0) {
        const owner = await tx.user.findUnique({
          where: { id: existing.authorId },
          select: {
            customMaxAttachmentsPerPlace: true,
            plan: {
              select: { slug: true, maxAttachmentsPerPlace: true },
            },
          },
        });
        const plan =
          owner?.plan ??
          (await tx.plan.findFirst({
            where: { isDefault: true, isActive: true },
            select: { slug: true, maxAttachmentsPerPlace: true },
          }));
        const maxAttachments =
          owner?.customMaxAttachmentsPerPlace ?? (plan ? plan.maxAttachmentsPerPlace : 2);

        const planModeEnabled = this.settingsService
          ? await this.settingsService.isPlanModeEnabled()
          : true;

        const currentCount = await tx.placeImage.count({ where: { placeId: id } });
        if (planModeEnabled && currentCount + addIds.length > maxAttachments) {
          throw new ForbiddenException({
            code: 'ATTACHMENT_LIMIT_REACHED',
            message: `You can attach up to ${maxAttachments} images per place on your plan.`,
            details: {
              used: currentCount + addIds.length,
              limit: maxAttachments,
              plan: plan?.slug ?? 'free',
            },
          });
        }

        const validCount = await tx.attachment.count({
          where: {
            id: { in: addIds },
            uploadedById: actor.id,
            placeImages: { none: {} },
          },
        });
        if (validCount !== addIds.length) {
          throw new BadRequestException({
            code: 'INVALID_ATTACHMENT',
            message: 'One or more attachments are invalid, already attached, or not owned by you',
          });
        }

        const maxSort = await tx.placeImage.aggregate({
          where: { placeId: id },
          _max: { sortOrder: true },
        });
        const startOrder = (maxSort._max.sortOrder ?? -1) + 1;

        await tx.placeImage.createMany({
          data: addIds.map((attachmentId, index) => ({
            placeId: id,
            attachmentId,
            sortOrder: startOrder + index,
          })),
        });
      }

      const placeRow = await tx.place.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.neighborhood !== undefined ? { neighborhood: dto.neighborhood.trim() } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
          ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
          ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
          ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
          ...(dto.tags !== undefined ? { tags: normalizePlaceTags(dto.tags) } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        },
        select: this.buildPlaceSelect(actor.id),
      });

      return { updated: placeRow, orphanKeys: keysToDelete };
    });

    if (orphanKeys.length > 0) {
      await Promise.allSettled(orphanKeys.map((key) => this.storage.delete(key)));
    }

    return this.serializePlace(updated, actor);
  }

  /** Reorders all attached images for a place (index 0 becomes cover). */
  async reorderAttachments(
    id: string,
    dto: ReorderPlaceAttachmentsDto,
    actor: AuthenticatedUser,
  ): Promise<PlaceResponse> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanEdit(existing, actor);

    const orderedIds = [...new Set(dto.attachmentIds)];
    const currentImages = await this.prisma.placeImage.findMany({
      where: { placeId: id },
      select: { attachmentId: true },
    });

    const currentSet = new Set(currentImages.map((img) => img.attachmentId));
    if (
      orderedIds.length !== currentSet.size ||
      orderedIds.some((attachmentId) => !currentSet.has(attachmentId))
    ) {
      throw new BadRequestException({
        code: 'INVALID_ATTACHMENT',
        message: 'Attachment order must include every image attached to this place',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      for (const [index, attachmentId] of orderedIds.entries()) {
        await tx.placeImage.update({
          where: { placeId_attachmentId: { placeId: id, attachmentId } },
          data: { sortOrder: index },
        });
      }

      return tx.place.findUniqueOrThrow({
        where: { id },
        select: this.buildPlaceSelect(actor.id),
      });
    });

    return this.serializePlace(updated, actor);
  }

  /** Saves a visible place to the authenticated user's personal list (idempotent). */
  async savePlace(id: string, actor: AuthenticatedUser): Promise<{ id: string; saved: true }> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        visibility: true,
        shares: {
          where: { sharedWithId: actor.id },
          select: { sharedWithId: true },
          take: 1,
        },
      },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanView(existing, actor);

    await this.prisma.savedPlace.upsert({
      where: { userId_placeId: { userId: actor.id, placeId: id } },
      create: { userId: actor.id, placeId: id },
      update: {},
    });

    return { id, saved: true };
  }

  /** Removes a place from the authenticated user's personal saved list (idempotent). */
  async unsavePlace(id: string, actor: AuthenticatedUser): Promise<{ id: string; saved: false }> {
    await this.prisma.savedPlace.deleteMany({
      where: { userId: actor.id, placeId: id },
    });

    return { id, saved: false };
  }

  /** Shares a place with another user by email (author-only, uniform response to avoid enumeration). */
  async sharePlace(
    id: string,
    dto: SharePlaceDto,
    actor: AuthenticatedUser,
  ): Promise<{ shared: true }> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanShare(existing, actor);

    const normalizedEmail = dto.email.trim().toLowerCase();
    if (normalizedEmail === actor.email.toLowerCase()) {
      throw new BadRequestException({
        code: 'SHARE_SELF_FORBIDDEN',
        message: 'You cannot share a place with yourself',
      });
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, isActive: true },
    });

    if (targetUser && targetUser.isActive && targetUser.id !== actor.id) {
      await this.prisma.placeShare.upsert({
        where: { placeId_sharedWithId: { placeId: id, sharedWithId: targetUser.id } },
        create: {
          placeId: id,
          sharedById: actor.id,
          sharedWithId: targetUser.id,
        },
        update: {},
      });
    }

    return { shared: true };
  }

  /** Lists users with whom a place has been shared (author-only). */
  async listShares(id: string, actor: AuthenticatedUser): Promise<PlaceShareItem[]> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanShare(existing, actor);

    const shares = await this.prisma.placeShare.findMany({
      where: { placeId: id },
      select: {
        id: true,
        createdAt: true,
        sharedWith: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return shares.map((share) => ({
      id: share.id,
      sharedWith: share.sharedWith,
      createdAt: share.createdAt.toISOString(),
    }));
  }

  /** Revokes a place share for a specific recipient user (author-only). */
  async revokeShare(
    id: string,
    targetUserId: string,
    actor: AuthenticatedUser,
  ): Promise<{ placeId: string; userId: string; revoked: true }> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanShare(existing, actor);

    await this.prisma.placeShare.deleteMany({
      where: { placeId: id, sharedWithId: targetUserId },
    });

    return { placeId: id, userId: targetUserId, revoked: true };
  }

  /** Deletes a place pin and cleans up any unreferenced attachment files from storage. */
  async deletePlace(id: string, actor: AuthenticatedUser): Promise<{ id: string }> {
    const existing = await this.prisma.place.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        visibility: true,
        images: {
          select: {
            attachmentId: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    this.policy.assertCanDelete(existing, actor);

    const candidateIds = (existing.images ?? []).map((img) => img.attachmentId);
    const orphanKeys = await this.prisma.$transaction(async (tx) => {
      await tx.place.delete({ where: { id } });

      if (candidateIds.length === 0) {
        return [] as string[];
      }

      const orphaned = await tx.attachment.findMany({
        where: { id: { in: candidateIds }, placeImages: { none: {} } },
        select: { id: true, storageKey: true },
      });

      if (orphaned.length > 0) {
        await tx.attachment.deleteMany({
          where: { id: { in: orphaned.map((item) => item.id) } },
        });
      }

      return orphaned.map((item) => item.storageKey);
    });

    if (orphanKeys.length > 0) {
      await Promise.allSettled(orphanKeys.map((key) => this.storage.delete(key)));
    }

    return { id };
  }

  /** Validates that the referenced category exists and is active. */
  private async assertValidCategory(categoryId: string): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    });

    if (!category) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY',
        message: 'Selected category does not exist or is inactive',
      });
    }
  }

  /** Parses a minLng,minLat,maxLng,maxLat bounding box string, clamping unwrapped MapLibre world bounds. */
  private parseBbox(bbox: string): [number, number, number, number] {
    const parts = bbox.split(',').map((part) => Number(part.trim()));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      throw new BadRequestException({
        code: 'INVALID_BBOX',
        message: 'bbox must be four comma-separated numbers: minLng,minLat,maxLng,maxLat',
      });
    }

    const [rawMinLng, rawMinLat, rawMaxLng, rawMaxLat] = parts as [number, number, number, number];
    const minLat = Math.max(-90, Math.min(90, rawMinLat));
    const maxLat = Math.max(-90, Math.min(90, rawMaxLat));
    const spansWorldLng = rawMaxLng - rawMinLng >= 360;
    const minLng = spansWorldLng ? -180 : Math.max(-180, Math.min(180, rawMinLng));
    const maxLng = spansWorldLng ? 180 : Math.max(-180, Math.min(180, rawMaxLng));

    if (minLng > maxLng || minLat > maxLat) {
      throw new BadRequestException({
        code: 'INVALID_BBOX',
        message: 'bbox coordinates are out of range',
      });
    }

    return [minLng, minLat, maxLng, maxLat];
  }

  /** Builds the Prisma select clause, including the current user's SavedPlace and PlaceShare rows when signed in. */
  buildPlaceSelect(actorId?: string) {
    if (!actorId) {
      return PLACE_SELECT;
    }

    return {
      ...PLACE_SELECT,
      saves: {
        where: { userId: actorId },
        select: { placeId: true },
        take: 1,
      },
      shares: {
        where: { sharedWithId: actorId },
        select: { sharedWithId: true },
        take: 1,
      },
    } as const;
  }

  /** Calculates great-circle distance in kilometers between two coordinates. */
  private calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
  }

  /** Serializes a Prisma Place record to the public API response without leaking author email. */
  serializePlace(
    place: PlaceRecord,
    actor?: AuthenticatedUser,
    distanceKm?: number,
  ): PlaceResponse {
    return {
      id: place.id,
      name: place.name,
      neighborhood: place.neighborhood,
      notes: place.notes,
      coordinates: [place.lng, place.lat],
      visibility: place.visibility,
      tags: place.tags ?? [],
      categoryId: place.categoryId,
      categorySlug: place.category.slug,
      author: {
        id: place.author.id,
        name: place.author.name,
        avatarUrl: place.author.avatarUrl,
      },
      images: (place.images ?? []).map((img) => ({
        attachmentId: img.attachment.id,
        url: this.storage.getUrl(img.attachment.storageKey),
        width: img.attachment.width,
        height: img.attachment.height,
        sortOrder: img.sortOrder,
        altText: img.altText,
      })),
      saved: Boolean(actor && place.saves && place.saves.length > 0),
      isOwner: Boolean(actor && actor.id === place.authorId),
      canEdit: this.policy.canEdit(place, actor),
      canDelete: this.policy.canDelete(place, actor),
      canShare: this.policy.canShare(place, actor),
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      createdAt: place.createdAt.toISOString(),
      updatedAt: place.updatedAt.toISOString(),
    };
  }
}
