import type { EngineSnapshot } from '../core/types/domain';

/**
 * Converts raw storage data into a valid EngineSnapshot, applying any
 * necessary version upgrades along the way.
 *
 * When the snapshot schema changes in the future:
 *   1. Bump EngineSnapshot.version in domain.ts
 *   2. Add an upgrade branch here: if (snap.version === N) return upgradeVNtoVN1(snap)
 *   3. Never delete old branches — users may have old data sitting in storage.
 *
 * Returns null when the data is absent, unrecognisable, or from a future version
 * we cannot handle. The caller treats null as "start fresh".
 */
export function migrateSnapshot(raw: unknown): EngineSnapshot | null {
  if (raw === null || raw === undefined || typeof raw !== 'object') return null;

  const snap = raw as Record<string, unknown>;

  if (snap['version'] === 1) {
    return snap as unknown as EngineSnapshot;
  }

  // Unknown or future version — discard rather than corrupt state.
  return null;
}
