import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { CollectionsService } from './collections.service.js';
import { CreateCollectionDto } from './dto/create-collection.dto.js';
import { ListCollectionsQueryDto } from './dto/list-collections-query.dto.js';
import { UpdateCollectionDto } from './dto/update-collection.dto.js';

@Controller('collections')
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  /** Lists collections visible to the caller (their own plus public collections). */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findAll(
    @Query() query: ListCollectionsQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    const items = await this.collectionsService.listCollections(query, actor);
    return sendSuccess(items, 'Collections fetched');
  }

  /** Returns a collection and its visible places. */
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findOne(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    const collection = await this.collectionsService.getCollectionById(id, actor);
    return sendSuccess(collection, 'Collection fetched');
  }

  /** Creates a new collection for the authenticated user. */
  @Post()
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_MUTATION)
  async create(@Body() dto: CreateCollectionDto, @CurrentUser() actor: AuthenticatedUser) {
    const collection = await this.collectionsService.createCollection(dto, actor);
    return sendSuccess(collection, 'Collection created');
  }

  /** Updates an existing collection owned by the authenticated user. */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateCollectionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const collection = await this.collectionsService.updateCollection(id, dto, actor);
    return sendSuccess(collection, 'Collection updated');
  }

  /** Deletes a collection owned by the authenticated user. */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_MUTATION)
  async remove(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.collectionsService.deleteCollection(id, actor);
    return sendSuccess(result, 'Collection deleted');
  }

  /** Adds a place to a collection owned by the authenticated user. */
  @Post(':id/places/:placeId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async addPlace(
    @Param('id') id: string,
    @Param('placeId') placeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const result = await this.collectionsService.addPlace(id, placeId, actor);
    return sendSuccess(result, 'Place added to collection');
  }

  /** Removes a place from a collection owned by the authenticated user. */
  @Delete(':id/places/:placeId')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async removePlace(
    @Param('id') id: string,
    @Param('placeId') placeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const result = await this.collectionsService.removePlace(id, placeId, actor);
    return sendSuccess(result, 'Place removed from collection');
  }
}
