import { Global, Module } from '@nestjs/common';
import { CACHE_SERVICE } from './cache.interface.js';
import { InMemoryCacheService } from './in-memory-cache.service.js';

@Global()
@Module({
  providers: [
    InMemoryCacheService,
    {
      provide: CACHE_SERVICE,
      useExisting: InMemoryCacheService,
    },
  ],
  exports: [CACHE_SERVICE, InMemoryCacheService],
})
export class CacheModule {}
