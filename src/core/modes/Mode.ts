import type { SessionConfig, Turn, ResponseRecord, RoleId } from '../types/domain';

export interface Mode {
  id: string;
  label: string;
  description: string;
  roles: RoleId[];
  rounds: number;
  buildPrompt(ctx: { config: SessionConfig; turn: Turn; history: ResponseRecord[] }): string;
  nextTurn(ctx: { config: SessionConfig; history: ResponseRecord[] }): Turn | null;
  /** All pending turns in the current round. Omit to keep sequential (default: wrap nextTurn). */
  activeTurns?(ctx: { config: SessionConfig; history: ResponseRecord[] }): Turn[];
}
