import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { PlacePolicy } from './place.policy.js';
import { PlacesController } from './places.controller.js';
import { PlacesService } from './places.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PlacesController],
  providers: [PlacesService, PlacePolicy, OptionalJwtAuthGuard],
  exports: [PlacesService, PlacePolicy],
})
export class PlacesModule {}
