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
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { CreatePlaceDto } from './dto/create-place.dto.js';
import { ListPlacesQueryDto } from './dto/list-places-query.dto.js';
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
  async findOne(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    const place = await this.placesService.getPlaceById(id, actor);
    return sendSuccess(place, 'Place fetched');
  }

  /** Creates a new place pin for the authenticated user. */
  @Post()
  @UseGuards(JwtAuthGuard)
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

  /** Saves a place to the authenticated user's personal list. */
  @Post(':id/save')
  @UseGuards(JwtAuthGuard)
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

  /** Deletes an existing place pin. */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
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
