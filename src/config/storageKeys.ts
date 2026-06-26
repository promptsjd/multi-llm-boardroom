/**
 * All Chrome storage keys used by the extension, centralised here so that:
 *   - key changes are a one-line diff in one file
 *   - any rename is visible to TypeScript across the whole codebase
 *   - future keys are added here rather than scattered as magic strings
 *
 * Key naming convention: <domain>-<type>-v<schema-version>
 * Bump the version suffix whenever the stored shape changes (see src/core/migrations.ts).
 */
export const STORAGE_KEYS = {
  SESSION: 'session-snapshot-v1',
} as const;
