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
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { CreatePlaceDto } from './dto/create-place.dto.js';
import { ListPlacesQueryDto } from './dto/list-places-query.dto.js';
import { ReorderPlaceAttachmentsDto } from './dto/reorder-place-attachments.dto.js';
import { SharePlaceDto } from './dto/share-place.dto.js';
import { UpdatePlaceDto } from './dto/update-place.dto.js';
import { PlacesService } from './places.service.js';

@Controller('places')
export class PlacesController {
  constructor(
    private readonly placesService: PlacesService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  /** Lists visible places filtered by viewport bbox, category, search, or nearby radius. */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findAll(
    @Query() query: ListPlacesQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    const result = await this.placesService.listPlaces(query, actor);
    return sendSuccess(result, 'Places fetched');
  }

  /** Returns a single place if the caller has permission to view it. */
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async findOne(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    const place = await this.placesService.getPlaceById(id, actor);
    return sendSuccess(place, 'Place fetched');
  }

  /** Creates a new place pin for the authenticated user. */
  @Post()
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_MUTATION)
  async create(@Body() dto: CreatePlaceDto, @CurrentUser() actor: AuthenticatedUser) {
    const place = await this.placesService.createPlace(dto, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_CREATED',
      targetType: 'Place',
      targetId: place.id,
      summary: `Created place ${place.name}`,
    });
    return sendSuccess(place, 'Place created');
  }

  /** Updates an existing place pin. */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePlaceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const place = await this.placesService.updatePlace(id, dto, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_UPDATED',
      targetType: 'Place',
      targetId: place.id,
      summary: `Updated place ${place.name}`,
    });
    return sendSuccess(place, 'Place updated');
  }

  /** Reorders attached images for an existing place (index 0 becomes cover). */
  @Patch(':id/attachments/order')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async reorderAttachments(
    @Param('id') id: string,
    @Body() dto: ReorderPlaceAttachmentsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const place = await this.placesService.reorderAttachments(id, dto, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_ATTACHMENTS_REORDERED',
      targetType: 'Place',
      targetId: id,
      summary: `Reordered images for place ${place.name}`,
    });
    return sendSuccess(place, 'Place images reordered');
  }

  /** Saves a place to the authenticated user's personal list. */
  @Post(':id/save')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async save(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.placesService.savePlace(id, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_SAVED',
      targetType: 'Place',
      targetId: id,
      summary: `Saved place ${id}`,
    });
    return sendSuccess(result, 'Place saved');
  }

  /** Removes a place from the authenticated user's personal saved list. */
  @Delete(':id/save')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async unsave(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.placesService.unsavePlace(id, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_UNSAVED',
      targetType: 'Place',
      targetId: id,
      summary: `Unsaved place ${id}`,
    });
    return sendSuccess(result, 'Place unsaved');
  }

  /** Shares a place with another user by email (author-only). */
  @Post(':id/share')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.STRICT)
  async share(
    @Param('id') id: string,
    @Body() dto: SharePlaceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const result = await this.placesService.sharePlace(id, dto, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_SHARED',
      targetType: 'Place',
      targetId: id,
      summary: `Shared place ${id}`,
    });
    return sendSuccess(result, 'Share invitation processed');
  }

  /** Lists users with whom a place has been shared (author-only). */
  @Get(':id/shares')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async listShares(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const shares = await this.placesService.listShares(id, actor);
    return sendSuccess(shares, 'Place shares fetched');
  }

  /** Revokes a place share for a specific recipient user (author-only). */
  @Delete(':id/share/:userId')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async revokeShare(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const result = await this.placesService.revokeShare(id, userId, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_SHARE_REVOKED',
      targetType: 'Place',
      targetId: id,
      summary: `Revoked place share ${id} for user ${userId}`,
    });
    return sendSuccess(result, 'Place share revoked');
  }

  /** Deletes an existing place pin. */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.USER_MUTATION)
  async remove(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.placesService.deletePlace(id, actor);
    void this.activityLogsService.record({
      userId: actor.id,
      action: 'PLACE_DELETED',
      targetType: 'Place',
      targetId: id,
      summary: `Deleted place ${id}`,
    });
    return sendSuccess(result, 'Place deleted');
  }
}
