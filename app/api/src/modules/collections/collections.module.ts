import { Module } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { AuthModule } from '../auth/auth.module.js';
import { PlacesModule } from '../places/places.module.js';
import { CollectionsController } from './collections.controller.js';
import { CollectionsService } from './collections.service.js';

@Module({
  imports: [AuthModule, PlacesModule],
  controllers: [CollectionsController],
  providers: [CollectionsService, OptionalJwtAuthGuard],
  exports: [CollectionsService],
})
export class CollectionsModule {}
