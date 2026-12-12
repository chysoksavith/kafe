import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /** Lists active categories for map filters and pin creation, or all when includeInactive=true. */
  @Get()
  async findAll(@Query('includeInactive') includeInactive?: string) {
    const categories = await this.categoriesService.listCategories(
      includeInactive === 'true',
    );
    return sendSuccess(categories, 'Categories fetched');
  }

  /** Returns the default category pre-selected when pinning a new place on the map. */
  @Get('default')
  async findDefault() {
    const category = await this.categoriesService.getDefaultCategory();
    return sendSuccess(category, 'Default category fetched');
  }

  /** Creates a new dynamic category (admin). */
  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async create(@Body() dto: CreateCategoryDto) {
    const category = await this.categoriesService.createCategory(dto);
    return sendSuccess(category, 'Category created');
  }

  /** Updates an existing category (admin). */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async update(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    const category = await this.categoriesService.updateCategory(id, dto);
    return sendSuccess(category, 'Category updated');
  }

  /** Deletes a non-default category (admin). */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('category:manage')
  async remove(@Param('id') id: string) {
    const result = await this.categoriesService.deleteCategory(id);
    return sendSuccess(result, 'Category deleted');
  }
}
