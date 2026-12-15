import { Global, Logger, Module } from '@nestjs/common';
import { LocalStorageService } from './local-storage.service.js';
import { R2StorageService } from './r2-storage.service.js';
import { STORAGE_SERVICE, type StorageService } from './storage.interface.js';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_SERVICE,
      useFactory: (): StorageService => {
        const driver = (process.env.STORAGE_DRIVER ?? 'local').trim().toLowerCase();
        const logger = new Logger(StorageModule.name);

        if (driver === 'r2') {
          logger.log('Using Cloudflare R2 storage driver');
          return new R2StorageService();
        }
        if (driver === 'local') {
          logger.log('Using local filesystem storage driver');
          return new LocalStorageService();
        }

        throw new Error(`Unsupported STORAGE_DRIVER "${driver}". Expected "local" or "r2".`);
      },
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}
