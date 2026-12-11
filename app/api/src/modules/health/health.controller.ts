import { Controller, Get } from '@nestjs/common';
import { sendResponse } from '../../common/utils/api-response.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return sendResponse({ status: 'ok', database: 'connected' }, 'Healthy');
    } catch {
      return sendResponse(
        { status: 'degraded', database: 'disconnected' },
        'Database disconnected',
      );
    }
  }
}
