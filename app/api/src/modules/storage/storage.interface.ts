export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface StorageService {
  save(key: string, buffer: Buffer): Promise<void>;
  delete(key: string): Promise<void>;
  getUrl(key: string): string;
}
