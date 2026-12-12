import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lists categories ordered by sortOrder; excludes inactive ones by default. */
  async listCategories(includeInactive = false) {
    return this.prisma.category.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    });
  }

  /** Returns the default active category used when pinning a new place on the map. */
  async getDefaultCategory() {
    const defaultCategory = await this.prisma.category.findFirst({
      where: { isDefault: true, isActive: true },
    });

    if (defaultCategory) {
      return defaultCategory;
    }

    const fallback = await this.prisma.category.findFirst({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    });

    if (!fallback) {
      throw new NotFoundException('No active categories found');
    }

    return fallback;
  }

  /** Converts a display name into a URL-safe lowercase slug. */
  private toSlug(value: string): string {
    const normalized = value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 45);
    return normalized || 'category';
  }

  /** Generates a unique slug by appending an incrementing numeric suffix on collision. */
  private async generateUniqueSlug(nameEn: string): Promise<string> {
    const base = this.toSlug(nameEn);
    let candidate = base;
    let suffix = 2;

    while (await this.prisma.category.findUnique({ where: { slug: candidate } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  /** Creates a new dynamic category with an auto-generated unique slug. */
  async createCategory(dto: CreateCategoryDto) {
    let slug: string;
    if (dto.slug) {
      slug = dto.slug.trim().toLowerCase();
      const existing = await this.prisma.category.findUnique({ where: { slug } });
      if (existing) {
        throw new ConflictException(`Category slug "${slug}" already exists`);
      }
    } else {
      slug = await this.generateUniqueSlug(dto.nameEn);
    }

    if (dto.isDefault && dto.isActive === false) {
      throw new BadRequestException('An inactive category cannot be set as default');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.category.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.category.create({
        data: {
          slug,
          nameEn: dto.nameEn.trim(),
          nameKm: dto.nameKm.trim(),
          icon: dto.icon?.trim() || null,
          color: dto.color?.trim() || null,
          sortOrder: dto.sortOrder ?? 0,
          isDefault: dto.isDefault ?? false,
          isActive: dto.isActive ?? true,
        },
      });
    });
  }

  /** Updates a category while preserving a single active default category. */
  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    const nextSlug = dto.slug?.trim().toLowerCase();
    if (nextSlug && nextSlug !== existing.slug) {
      const duplicate = await this.prisma.category.findUnique({
        where: { slug: nextSlug },
      });
      if (duplicate) {
        throw new ConflictException(`Category slug "${nextSlug}" already exists`);
      }
    }

    const nextActive = dto.isActive ?? existing.isActive;
    const nextDefault = dto.isDefault ?? existing.isDefault;

    if (nextDefault && !nextActive) {
      throw new BadRequestException('An inactive category cannot be set as default');
    }

    if (existing.isDefault && dto.isDefault === false) {
      throw new BadRequestException(
        'Assign another category as default before unsetting this default',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.category.updateMany({
          where: { isDefault: true, NOT: { id } },
          data: { isDefault: false },
        });
      }

      return tx.category.update({
        where: { id },
        data: {
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn.trim() } : {}),
          ...(dto.nameKm !== undefined ? { nameKm: dto.nameKm.trim() } : {}),
          ...(dto.icon !== undefined ? { icon: dto.icon.trim() || null } : {}),
          ...(dto.color !== undefined ? { color: dto.color.trim() || null } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });
  }

  /** Deletes a non-default category by ID. */
  async deleteCategory(id: string) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    if (existing.isDefault) {
      throw new BadRequestException(
        'Cannot delete the default category; assign another default first',
      );
    }

    await this.prisma.category.delete({ where: { id } });
    return { deleted: true, id };
  }
}
