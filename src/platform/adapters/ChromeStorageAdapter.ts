import type { StoragePort } from '../../core/ports/StoragePort';

export class ChromeStorageAdapter implements StoragePort {
  async save(key: string, value: unknown): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  }

  async load<T>(key: string): Promise<T | null> {
    const result = await chrome.storage.local.get(key);
    const value = result[key];
    return value !== undefined ? (value as T) : null;
  }
}
