import type { SessionConfig, ResponseRecord, Turn, EngineSnapshot } from '../types/domain';
import type { Mode } from '../modes/Mode';
import { Transcript } from '../transcript/Transcript';

export class SessionEngine {
  private constructor(
    private readonly config: SessionConfig,
    private readonly mode: Mode,
    private history: ResponseRecord[],
  ) {}

  static start(config: SessionConfig, mode: Mode): SessionEngine {
    if (config.maxRounds < 1) {
      throw new Error('maxRounds must be >= 1');
    }
    return new SessionEngine(config, mode, []);
  }

  static rehydrate(snapshot: EngineSnapshot, mode: Mode): SessionEngine {
    return new SessionEngine(snapshot.config, mode, [...snapshot.history]);
  }

  activeTurns(): Turn[] {
    if (this.mode.activeTurns) {
      return this.mode.activeTurns({ config: this.config, history: this.history });
    }
    const turn = this.mode.nextTurn({ config: this.config, history: this.history });
    return turn ? [turn] : [];
  }

  currentTurn(): Turn | null {
    return this.activeTurns()[0] ?? null;
  }

  buildCurrentPrompt(): string {
    const turn = this.currentTurn();
    if (!turn) throw new Error('Cannot build prompt: session is complete');
    return this.mode.buildPrompt({ config: this.config, turn, history: this.history });
  }

  submitResponse(roleId: string, text: string): void {
    const turns = this.activeTurns();
    const turn = turns.find(t => t.roleId === roleId);
    if (!turn) throw new Error(`No active turn for role "${roleId}"`);
    this.history = [
      ...this.history,
      { round: turn.round, phase: turn.phase, roleId: turn.roleId, modelId: turn.modelId, text },
    ];
  }

  isComplete(): boolean {
    return this.activeTurns().length === 0;
  }

  transcript(): Transcript {
    return new Transcript(this.config, this.history);
  }

  snapshot(): EngineSnapshot {
    return { version: 1, config: this.config, history: [...this.history] };
  }
}
