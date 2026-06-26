import type { Mode } from './Mode';
import type { SessionConfig, Turn, ResponseRecord, Phase } from '../types/domain';
import { interpolate } from '../prompts/PromptTemplate';
import { boardroomEvaluation } from '../prompts/templates/boardroomSimple.v1';
import { getModel } from '../models/ModelRegistry';

function advisorIndex(roleId: string): number {
  const m = roleId.match(/^advisor-(\d+)$/);
  return m ? parseInt(m[1], 10) : 0;
}

function derivePhase(round: number, maxRounds: number): Phase {
  if (round === 1) return 'evaluation';
  if (round === maxRounds) return 'conclusion';
  return 'challenge';
}

function resolveAdvisorLabel(
  config: SessionConfig,
  roleId: string,
  modelId: string,
): string {
  if (config.revealOpponentIdentity) {
    try { return getModel(modelId).displayName; } catch { /* fall through */ }
  }
  return `Advisor ${advisorIndex(roleId)}`;
}

const phasePrompt: Record<Phase, (config: SessionConfig) => string> = {
  evaluation: (config) => interpolate(boardroomEvaluation, {
    IDEA: config.topic,
    CONTEXT: config.constraints,
  }),
};

function pendingAdvisorsForRound(
  advisors: Array<{ roleId: string; modelId: string }>,
  history: ResponseRecord[],
  round: number,
  maxRounds: number,
): Turn[] {
  if (round > maxRounds) return [];
  const responded = new Set(history.filter(r => r.round === round).map(r => r.roleId));
  const phase = derivePhase(round, maxRounds);
  return advisors
    .filter(a => !responded.has(a.roleId))
    .map(a => ({ round, phase, roleId: a.roleId, modelId: a.modelId }));
}

function currentRound(history: ResponseRecord[], advisors: Array<{ roleId: string }>, maxRounds: number): number {
  if (history.length === 0) return 1;
  const lastRound = history[history.length - 1].round;
  const respondedThisRound = new Set(history.filter(r => r.round === lastRound).map(r => r.roleId));
  const allDone = advisors.every(a => respondedThisRound.has(a.roleId));
  return allDone ? lastRound + 1 : lastRound;
}

export const boardroomMode: Mode = {
  id: 'boardroom',
  label: 'Boardroom',
  description: 'Put your idea in front of a room of AI advisors.',
  roles: ['advisor-1', 'advisor-2', 'advisor-3', 'advisor-4'],
  rounds: 1,

  buildPrompt({ config, turn }) {
    const builder = phasePrompt[turn.phase];
    if (!builder) throw new Error(`No prompt template for phase "${turn.phase}"`);
    return builder(config);
  },

  activeTurns({ config, history }) {
    const advisors = [...config.roles].sort((a, b) => advisorIndex(a.roleId) - advisorIndex(b.roleId));
    const round = currentRound(history, advisors, config.maxRounds);
    return pendingAdvisorsForRound(advisors, history, round, config.maxRounds);
  },

  nextTurn({ config, history }) {
    const turns = this.activeTurns!({ config, history });
    return turns[0] ?? null;
  },
};

