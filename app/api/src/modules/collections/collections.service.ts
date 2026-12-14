import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import type { PlaceVisibility, Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PlacePolicy } from '../places/place.policy.js';
import {
  PlacesService,
  type PlaceRecord,
  type PlaceResponse,
} from '../places/places.service.js';
import type { CreateCollectionDto } from './dto/create-collection.dto.js';
import type { ListCollectionsQueryDto } from './dto/list-collections-query.dto.js';
import type { UpdateCollectionDto } from './dto/update-collection.dto.js';

export interface CollectionSummary {
  id: string;
  name: string;
  description: string;
  visibility: PlaceVisibility;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  placeCount: number;
  isOwner: boolean;
  containsPlace?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetail extends CollectionSummary {
  places: PlaceResponse[];
}

const COLLECTION_SUMMARY_SELECT = {
  id: true,
  name: true,
  description: true,
  visibility: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
    },
  },
  _count: {
    select: {
      places: true,
    },
  },
} as const;

@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly placesService: PlacesService,
    private readonly placePolicy: PlacePolicy,
  ) {}

  /** Lists collections visible to the actor (their own plus public collections). */
  async listCollections(
    query: ListCollectionsQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<CollectionSummary[]> {
    let where: Prisma.CollectionWhereInput;

    if (query.mine) {
      if (!actor) {
        return [];
      }
      where = { authorId: actor.id };
    } else if (actor) {
      where = {
        OR: [{ authorId: actor.id }, { visibility: 'PUBLIC' }],
      };
    } else {
      where = { visibility: 'PUBLIC' };
    }

    const rows = await this.prisma.collection.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      take: 100,
      select: {
        ...COLLECTION_SUMMARY_SELECT,
        ...(query.placeId
          ? {
              places: {
                where: { placeId: query.placeId },
                select: { placeId: true },
                take: 1,
              },
            }
          : {}),
      },
    });

    return rows.map((row) => {
      const placesArr = 'places' in row && Array.isArray(row.places) ? row.places : undefined;
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        visibility: row.visibility,
        author: row.author,
        placeCount: row._count.places,
        isOwner: Boolean(actor && actor.id === row.authorId),
        ...(query.placeId ? { containsPlace: Boolean(placesArr && placesArr.length > 0) } : {}),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    });
  }

  /** Returns a single collection and its visible places. */
  async getCollectionById(
    id: string,
    actor?: AuthenticatedUser,
  ): Promise<CollectionDetail> {
    const placeSelect = this.placesService.buildPlaceSelect(actor?.id);

    const collection = await this.prisma.collection.findUnique({
      where: { id },
      select: {
        ...COLLECTION_SUMMARY_SELECT,
        places: {
          orderBy: [{ sortOrder: 'asc' }, { addedAt: 'asc' }],
          select: {
            place: {
              select: placeSelect,
            },
          },
        },
      },
    });

    if (!collection) {
      throw new NotFoundException({
        code: 'COLLECTION_NOT_FOUND',
        message: 'Collection not found',
      });
    }

    if (collection.visibility === 'PRIVATE' && collection.authorId !== actor?.id) {
      throw new NotFoundException({
        code: 'COLLECTION_NOT_FOUND',
        message: 'Collection not found',
      });
    }

    const visiblePlaces = collection.places
      .map((entry) => entry.place as PlaceRecord)
      .filter((place) => this.placePolicy.canView(place, actor))
      .map((place) => this.placesService.serializePlace(place, actor));

    return {
      id: collection.id,
      name: collection.name,
      description: collection.description,
      visibility: collection.visibility,
      author: collection.author,
      placeCount: visiblePlaces.length,
      isOwner: Boolean(actor && actor.id === collection.authorId),
      createdAt: collection.createdAt.toISOString(),
      updatedAt: collection.updatedAt.toISOString(),
      places: visiblePlaces,
    };
  }

  /** Creates a new collection owned by the authenticated user. */
  async createCollection(
    dto: CreateCollectionDto,
    actor: AuthenticatedUser,
  ): Promise<CollectionSummary> {
    const created = await this.prisma.collection.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        visibility: dto.visibility ?? 'PRIVATE',
        authorId: actor.id,
      },
      select: COLLECTION_SUMMARY_SELECT,
    });

    return {
      id: created.id,
      name: created.name,
      description: created.description,
      visibility: created.visibility,
      author: created.author,
      placeCount: created._count.places,
      isOwner: true,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  /** Updates a collection's name, description, or visibility (author-only). */
  async updateCollection(
    id: string,
    dto: UpdateCollectionDto,
    actor: AuthenticatedUser,
  ): Promise<CollectionSummary> {
    await this.assertCollectionOwner(id, actor);

    const updated = await this.prisma.collection.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
      },
      select: COLLECTION_SUMMARY_SELECT,
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      visibility: updated.visibility,
      author: updated.author,
      placeCount: updated._count.places,
      isOwner: true,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  /** Deletes a collection owned by the authenticated user. */
  async deleteCollection(id: string, actor: AuthenticatedUser): Promise<{ id: string }> {
    await this.assertCollectionOwner(id, actor);
    await this.prisma.collection.delete({ where: { id } });
    return { id };
  }

  /** Adds a visible place to a collection owned by the authenticated user. */
  async addPlace(
    collectionId: string,
    placeId: string,
    actor: AuthenticatedUser,
  ): Promise<{ collectionId: string; placeId: string; added: true }> {
    await this.assertCollectionOwner(collectionId, actor);

    const place = await this.prisma.place.findUnique({
      where: { id: placeId },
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

    if (!place || !this.placePolicy.canView(place, actor)) {
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Place not found',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      const count = await tx.collectionPlace.count({ where: { collectionId } });
      await tx.collectionPlace.upsert({
        where: { collectionId_placeId: { collectionId, placeId } },
        create: { collectionId, placeId, sortOrder: count },
        update: {},
      });
      await tx.collection.update({
        where: { id: collectionId },
        data: { updatedAt: new Date() },
      });
    });

    return { collectionId, placeId, added: true };
  }

  /** Removes a place from a collection owned by the authenticated user. */
  async removePlace(
    collectionId: string,
    placeId: string,
    actor: AuthenticatedUser,
  ): Promise<{ collectionId: string; placeId: string; removed: true }> {
    await this.assertCollectionOwner(collectionId, actor);

    await this.prisma.collectionPlace.deleteMany({
      where: { collectionId, placeId },
    });

    return { collectionId, placeId, removed: true };
  }

  /** Ensures the collection exists, is visible, and is owned by the actor. */
  private async assertCollectionOwner(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    const existing = await this.prisma.collection.findUnique({
      where: { id },
      select: { id: true, authorId: true, visibility: true },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'COLLECTION_NOT_FOUND',
        message: 'Collection not found',
      });
    }

    if (existing.authorId !== actor.id) {
      if (existing.visibility === 'PRIVATE') {
        throw new NotFoundException({
          code: 'COLLECTION_NOT_FOUND',
          message: 'Collection not found',
        });
      }
      throw new ForbiddenException({
        code: 'COLLECTION_FORBIDDEN',
        message: 'Only the collection owner can modify this collection',
      });
    }
  }
}
