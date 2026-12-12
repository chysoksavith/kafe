import { Global, Module } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { AuthModule } from '../auth/auth.module.js';
import { ErrorLogsController } from './error-logs.controller.js';
import { ErrorLogsService } from './error-logs.service.js';
import { TelegramService } from './telegram.service.js';

@Global()
@Module({
  imports: [AuthModule],
  controllers: [ErrorLogsController],
  providers: [ErrorLogsService, TelegramService, PermissionsGuard],
  exports: [ErrorLogsService, TelegramService],
})
export class ErrorLogsModule {}
