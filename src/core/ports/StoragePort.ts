export interface StoragePort {
  save(key: string, value: unknown): Promise<void>;
  load<T>(key: string): Promise<T | null>;
}
