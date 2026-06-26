import type { ModelDef } from '../types/domain';

const registry = new Map<string, ModelDef>();

export function registerModel(model: ModelDef): void {
  registry.set(model.id, model);
}

export function getModel(id: string): ModelDef {
  const model = registry.get(id);
  if (!model) throw new Error(`Model "${id}" is not registered`);
  return model;
}

export function listModels(): ModelDef[] {
  return [...registry.values()];
}
