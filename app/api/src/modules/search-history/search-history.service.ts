import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface SearchHistoryItem {
  id: string;
  query: string;
  updatedAt: string;
}

const MAX_HISTORY_ITEMS = 10;

@Injectable()
export class SearchHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the authenticated user's latest search queries (up to 10). */
  async list(userId: string): Promise<SearchHistoryItem[]> {
    const rows = await this.prisma.searchHistory.findMany({
      where: { userId },
      select: { id: true, query: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: MAX_HISTORY_ITEMS,
    });

    return rows.map((row) => ({
      id: row.id,
      query: row.query,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  /** Records or bumps a search query for the user, capping total history at 10 items. */
  async record(userId: string, rawQuery: string): Promise<SearchHistoryItem> {
    const query = rawQuery.trim();
    if (!query) {
      throw new BadRequestException({
        code: 'INVALID_SEARCH_QUERY',
        message: 'Search query cannot be empty',
      });
    }

    const saved = await this.prisma.searchHistory.upsert({
      where: { userId_query: { userId, query } },
      create: { userId, query },
      update: { updatedAt: new Date() },
      select: { id: true, query: true, updatedAt: true },
    });

    const staleRows = await this.prisma.searchHistory.findMany({
      where: { userId },
      select: { id: true },
      orderBy: { updatedAt: 'desc' },
      skip: MAX_HISTORY_ITEMS,
    });

    if (staleRows.length > 0) {
      await this.prisma.searchHistory.deleteMany({
        where: { id: { in: staleRows.map((row) => row.id) } },
      });
    }

    return {
      id: saved.id,
      query: saved.query,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  /** Deletes a single search history entry owned by the user. */
  async remove(userId: string, id: string): Promise<{ deleted: boolean }> {
    const result = await this.prisma.searchHistory.deleteMany({
      where: { id, userId },
    });
    return { deleted: result.count > 0 };
  }

  /** Clears all search history entries for the user. */
  async clear(userId: string): Promise<{ cleared: number }> {
    const result = await this.prisma.searchHistory.deleteMany({
      where: { userId },
    });
    return { cleared: result.count };
  }
}
