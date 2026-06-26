import { interpolate } from '../prompts/PromptTemplate';
import { judgePrompt } from '../prompts/templates/judgeSimple.v1';
import type { ResponseRecord } from '../types/domain';
import { getModel } from '../models/ModelRegistry';

function labelledResponse(record: ResponseRecord): string {
  let name: string;
  try { name = getModel(record.modelId).displayName; } catch { name = record.modelId; }
  return `[${name.toUpperCase()}]\n${record.text}`;
}

export function buildJudgePrompt(history: ResponseRecord[]): string {
  const responses = history.map(labelledResponse).join('\n\n---\n\n');
  return interpolate(judgePrompt, { RESPONSES: responses });
}
