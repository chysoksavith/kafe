import {
  Controller,
  Delete,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { AttachmentsService, type UploadedImageFile } from './attachments.service.js';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

@Controller('attachments')
@UseGuards(JwtAuthGuard)
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  /** Uploads and normalizes a place image (5 MB max, JPEG/PNG/WebP magic bytes, EXIF stripped). */
  @Post()
  @RateLimit({ limit: 20, ttlMs: 60_000 })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  async upload(
    @UploadedFile() file: UploadedImageFile | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    const attachment = await this.attachmentsService.uploadImage(file, actor);
    return sendSuccess(attachment, 'Image uploaded');
  }

  /** Deletes an attachment and its underlying storage file. */
  @Delete(':id')
  @RateLimit(RATE_LIMITS.USER_WRITE)
  async remove(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const result = await this.attachmentsService.deleteAttachment(id, actor);
    return sendSuccess(result, 'Attachment deleted');
  }
}
