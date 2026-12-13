import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp, { type OutputInfo } from 'sharp';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PlacePolicy } from '../places/place.policy.js';
import { STORAGE_SERVICE, type StorageService } from '../storage/storage.interface.js';
import { isSupportedImageBuffer } from './magic-bytes.js';

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype?: string;
}

export interface AttachmentResponse {
  id: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

const MAX_PENDING_ATTACHMENTS = 10;
const MAX_IMAGE_DIMENSION = 1600;
const ORPHAN_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

@Injectable()
export class AttachmentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttachmentsService.name);
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly placePolicy: PlacePolicy,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  /** Schedules hourly cleanup for orphaned unattached uploads older than 24 hours. */
  onModuleInit(): void {
    this.cleanupTimer = setInterval(() => {
      void this.cleanupOrphanedAttachments().catch((err: unknown) => {
        this.logger.warn(`Failed to clean up orphaned attachments: ${String(err)}`);
      });
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref();
  }

  /** Clears the orphan cleanup interval on shutdown. */
  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /** Validates magic bytes, resizes oversized images, strips EXIF via sharp WebP conversion, and stores the upload. */
  async uploadImage(
    file: UploadedImageFile | undefined,
    actor: AuthenticatedUser,
  ): Promise<AttachmentResponse> {
    if (!file || !file.buffer || !isSupportedImageBuffer(file.buffer)) {
      throw new BadRequestException({
        code: 'INVALID_FILE_TYPE',
        message: 'Only JPEG, PNG, and WebP images are supported',
      });
    }

    const pendingCount = await this.prisma.attachment.count({
      where: {
        uploadedById: actor.id,
        placeImages: { none: {} },
      },
    });

    if (pendingCount >= MAX_PENDING_ATTACHMENTS) {
      throw new HttpException(
        {
          code: 'PENDING_UPLOAD_LIMIT_REACHED',
          message: `You have reached the limit of ${MAX_PENDING_ATTACHMENTS} pending uploads.`,
          details: { pending: pendingCount, limit: MAX_PENDING_ATTACHMENTS },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    let processed: { data: Buffer; info: OutputInfo };
    try {
      processed = await sharp(file.buffer)
        .rotate()
        .resize({
          width: MAX_IMAGE_DIMENSION,
          height: MAX_IMAGE_DIMENSION,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new BadRequestException({
        code: 'INVALID_FILE_TYPE',
        message: 'Unable to process image file',
      });
    }

    const storageKey = `places/${randomUUID()}.webp`;
    await this.storage.save(storageKey, processed.data);

    try {
      const attachment = await this.prisma.attachment.create({
        data: {
          storageKey,
          mimeType: 'image/webp',
          sizeBytes: processed.info.size,
          width: processed.info.width,
          height: processed.info.height,
          uploadedById: actor.id,
        },
      });

      return {
        id: attachment.id,
        url: this.storage.getUrl(attachment.storageKey),
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        width: attachment.width,
        height: attachment.height,
        createdAt: attachment.createdAt.toISOString(),
      };
    } catch (err) {
      await this.storage.delete(storageKey).catch(() => undefined);
      throw err;
    }
  }

  /** Deletes an attachment if the actor uploaded it or can edit its linked place. */
  async deleteAttachment(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<{ id: string; deleted: true }> {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id },
      select: {
        id: true,
        storageKey: true,
        uploadedById: true,
        placeImages: {
          select: {
            place: {
              select: {
                authorId: true,
                visibility: true,
              },
            },
          },
        },
      },
    });

    if (!attachment) {
      throw new NotFoundException({
        code: 'ATTACHMENT_NOT_FOUND',
        message: 'Attachment not found',
      });
    }

    const isUploader = attachment.uploadedById === actor.id;
    const canEditLinkedPlace = attachment.placeImages.some((link) =>
      this.placePolicy.canEdit(link.place, actor),
    );

    if (!isUploader && !canEditLinkedPlace) {
      throw new ForbiddenException({
        code: 'ATTACHMENT_FORBIDDEN',
        message: 'You do not have permission to delete this attachment',
      });
    }

    await this.prisma.attachment.delete({ where: { id } });
    await this.storage.delete(attachment.storageKey);

    return { id, deleted: true };
  }

  /** Removes unattached uploads older than 24 hours from database and storage. */
  async cleanupOrphanedAttachments(olderThanMs = ORPHAN_MAX_AGE_MS): Promise<number> {
    const cutoff = new Date(Date.now() - olderThanMs);
    const orphans = await this.prisma.attachment.findMany({
      where: {
        createdAt: { lt: cutoff },
        placeImages: { none: {} },
      },
      select: { id: true, storageKey: true },
      take: 200,
    });

    if (orphans.length === 0) {
      return 0;
    }

    await this.prisma.attachment.deleteMany({
      where: { id: { in: orphans.map((item) => item.id) } },
    });

    await Promise.allSettled(orphans.map((item) => this.storage.delete(item.storageKey)));
    return orphans.length;
  }
}
