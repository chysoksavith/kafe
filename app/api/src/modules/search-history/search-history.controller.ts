import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { CreateSearchHistoryDto } from './dto/create-search-history.dto.js';
import { SearchHistoryService } from './search-history.service.js';

@Controller('search-history')
@UseGuards(JwtAuthGuard)
export class SearchHistoryController {
  constructor(private readonly searchHistoryService: SearchHistoryService) {}

  /** Lists the current user's recent search history. */
  @Get()
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  async list(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.searchHistoryService.list(user.id);
    return sendSuccess(data);
  }

  /** Records or bumps a search query in the current user's history. */
  @Post()
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async record(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSearchHistoryDto) {
    const data = await this.searchHistoryService.record(user.id, dto.query);
    return sendSuccess(data);
  }

  /** Removes a single search history item owned by the current user. */
  @Delete(':id')
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const data = await this.searchHistoryService.remove(user.id, id);
    return sendSuccess(data);
  }

  /** Clears all search history items for the current user. */
  @Delete()
  @RateLimit(RATE_LIMITS.STRICT)
  async clear(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.searchHistoryService.clear(user.id);
    return sendSuccess(data);
  }
}
