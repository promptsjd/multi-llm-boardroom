import type { Mode } from './Mode';

const registry = new Map<string, Mode>();

export function registerMode(mode: Mode): void {
  registry.set(mode.id, mode);
}

export function getMode(id: string): Mode {
  const mode = registry.get(id);
  if (!mode) throw new Error(`Mode "${id}" is not registered`);
  return mode;
}

export function listModes(): Mode[] {
  return [...registry.values()];
}
