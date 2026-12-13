import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SearchHistoryController } from './search-history.controller.js';
import { SearchHistoryService } from './search-history.service.js';

@Module({
  imports: [AuthModule],
  controllers: [SearchHistoryController],
  providers: [SearchHistoryService],
})
export class SearchHistoryModule {}
