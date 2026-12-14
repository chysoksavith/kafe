import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CACHE_SERVICE, type CacheService } from '../cache/cache.interface.js';
import type { CreatePlanDto } from './dto/create-plan.dto.js';
import type { UpdatePlanDto } from './dto/update-plan.dto.js';

const PLAN_CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_KEY_ACTIVE_PLANS = 'plans:active';

@Injectable()
export class PlansService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_SERVICE) private readonly cache: CacheService,
  ) {}

  /** Clears cached public plan list after an admin mutation. */
  private async invalidateCache() {
    await this.cache.del(CACHE_KEY_ACTIVE_PLANS);
  }

  /** Lists active plans ordered by price for public comparison. */
  async listActivePlans() {
    const cached =
      await this.cache.get<Awaited<ReturnType<PrismaService['plan']['findMany']>>>(
        CACHE_KEY_ACTIVE_PLANS,
      );
    if (cached) {
      return cached;
    }

    const plans = await this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: [{ priceCents: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        maxPlaces: true,
        maxAttachmentsPerPlace: true,
        priceCents: true,
        isDefault: true,
        isActive: true,
      },
    });

    await this.cache.set(CACHE_KEY_ACTIVE_PLANS, plans, PLAN_CACHE_TTL_MS);
    return plans;
  }

  /** Lists all plans (including inactive) with assigned user counts for admin management. */
  async listAllPlans() {
    return this.prisma.plan.findMany({
      orderBy: [{ priceCents: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        maxPlaces: true,
        maxAttachmentsPerPlace: true,
        priceCents: true,
        isDefault: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { users: true },
        },
      },
    });
  }

  /** Converts a plan name into a URL-safe lowercase slug. */
  private toSlug(value: string): string {
    const normalized = value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 35);
    return normalized || 'plan';
  }

  /** Generates a unique slug by appending an incrementing numeric suffix on collision. */
  private async generateUniqueSlug(name: string): Promise<string> {
    const base = this.toSlug(name);
    let candidate = base;
    let suffix = 2;

    while (await this.prisma.plan.findUnique({ where: { slug: candidate } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  /** Creates a new pricing plan with optional default-plan promotion. */
  async createPlan(dto: CreatePlanDto) {
    let slug: string;
    if (dto.slug) {
      slug = dto.slug.trim().toLowerCase();
      const existing = await this.prisma.plan.findUnique({ where: { slug } });
      if (existing) {
        throw new ConflictException(`Plan slug "${slug}" already exists`);
      }
    } else {
      slug = await this.generateUniqueSlug(dto.name);
    }

    if (dto.isDefault && dto.isActive === false) {
      throw new BadRequestException('An inactive plan cannot be set as default');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.plan.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.plan.create({
        data: {
          slug,
          name: dto.name.trim(),
          maxPlaces: dto.maxPlaces === undefined ? null : dto.maxPlaces,
          maxAttachmentsPerPlace: dto.maxAttachmentsPerPlace ?? 3,
          priceCents: dto.priceCents ?? 0,
          isDefault: dto.isDefault ?? false,
          isActive: dto.isActive ?? true,
        },
      });
    });

    await this.invalidateCache();
    return created;
  }

  /** Updates an existing pricing plan while preserving a single active default plan. */
  async updatePlan(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.plan.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Plan not found');
    }

    const nextSlug = dto.slug?.trim().toLowerCase();
    if (nextSlug && nextSlug !== existing.slug) {
      const duplicate = await this.prisma.plan.findUnique({
        where: { slug: nextSlug },
      });
      if (duplicate) {
        throw new ConflictException(`Plan slug "${nextSlug}" already exists`);
      }
    }

    const nextActive = dto.isActive ?? existing.isActive;
    const nextDefault = dto.isDefault ?? existing.isDefault;

    if (nextDefault && !nextActive) {
      throw new BadRequestException('An inactive plan cannot be set as default');
    }

    if (existing.isDefault && dto.isDefault === false) {
      throw new BadRequestException(
        'Assign another plan as default before unsetting this default',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.plan.updateMany({
          where: { isDefault: true, NOT: { id } },
          data: { isDefault: false },
        });
      }

      return tx.plan.update({
        where: { id },
        data: {
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.maxPlaces !== undefined ? { maxPlaces: dto.maxPlaces } : {}),
          ...(dto.maxAttachmentsPerPlace !== undefined
            ? { maxAttachmentsPerPlace: dto.maxAttachmentsPerPlace }
            : {}),
          ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });

    await this.invalidateCache();
    return updated;
  }

  /** Deletes a non-default plan that has no assigned users. */
  async deletePlan(id: string) {
    const existing = await this.prisma.plan.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Plan not found');
    }

    if (existing.isDefault) {
      throw new BadRequestException(
        'Cannot delete the default plan; assign another default first',
      );
    }

    if (existing._count.users > 0) {
      throw new BadRequestException(
        'Cannot delete a plan with assigned users; reassign them first',
      );
    }

    await this.prisma.plan.delete({ where: { id } });
    await this.invalidateCache();
    return { deleted: true, id };
  }
}
