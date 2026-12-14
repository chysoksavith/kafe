import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { AuthModule } from '../auth/auth.module.js';
import { PlansController } from './plans.controller.js';
import { PlansService } from './plans.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PlansController],
  providers: [PlansService, PermissionsGuard],
  exports: [PlansService],
})
export class PlansModule {}
