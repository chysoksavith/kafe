import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Controller('categories')
export class CategoriesController {
  constructor(
    private readonly categoriesService: CategoriesService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  /** Lists active categories for map filters and pin creation, or all when includeInactive=true. */
  @Get()
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findAll(
    @Query('includeInactive') includeInactive: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const showInactive = includeInactive === 'true';
    res.setHeader(
      'Cache-Control',
      showInactive ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300',
    );
    const categories = await this.categoriesService.listCategories(showInactive);
    return sendSuccess(categories, 'Categories fetched');
  }

  /** Returns the default category pre-selected when pinning a new place on the map. */
  @Get('default')
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findDefault(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const category = await this.categoriesService.getDefaultCategory();
    return sendSuccess(category, 'Default category fetched');
  }

  /** Creates a new dynamic category (admin). */
  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async create(@Body() dto: CreateCategoryDto, @CurrentUser() actor: AuthenticatedUser) {
    const category = await this.categoriesService.createCategory(dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'CATEGORY_CREATED',
      targetType: 'Category',
      targetId: category.id,
      summary: `Created category ${category.nameEn} (${category.slug})`,
    });
    return sendSuccess(category, 'Category created');
  }

  /** Updates an existing category (admin). */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const category = await this.categoriesService.updateCategory(id, dto);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'CATEGORY_UPDATED',
      targetType: 'Category',
      targetId: id,
      summary: `Updated category ${category.nameEn} (${category.slug})`,
    });
    return sendSuccess(category, 'Category updated');
  }

  /** Deletes a non-default category (admin). */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async remove(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.categoriesService.deleteCategory(id);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'CATEGORY_DELETED',
      targetType: 'Category',
      targetId: id,
      summary: `Deleted category ${id}`,
    });
    return sendSuccess(result, 'Category deleted');
  }
}
