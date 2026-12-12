import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlacePolicy } from '../places/place.policy.js';
import { AttachmentsController } from './attachments.controller.js';
import { AttachmentsService } from './attachments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AttachmentsController],
  providers: [AttachmentsService, PlacePolicy],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}
