import type { SessionConfig, ResponseRecord, Phase, RoleId, Outcome } from '../types/domain';
import { parseConfidence, parseConcede, type Confidence } from '../prompts/sentinels';

// Fallback phase derivation for old snapshots that predate phase storage.
function legacyPhase(round: number, maxRounds: number): Phase {
  if (round === 1) return 'opening';
  if (round === maxRounds) return 'closing';
  return 'middle';
}

export interface TranscriptTurn {
  round: number;
  phase: Phase;
  roleId: RoleId;
  modelId: string;
  text: string;
  confidence?: Confidence;
  conceded: boolean;
}

export class Transcript {
  readonly turns: TranscriptTurn[];
  readonly outcome: Outcome;
  private readonly config: SessionConfig;

  constructor(config: SessionConfig, history: ResponseRecord[]) {
    this.config = config;
    this.turns = history.map(r => ({
      round: r.round,
      phase: r.phase ?? legacyPhase(r.round, config.maxRounds),
      roleId: r.roleId,
      modelId: r.modelId,
      text: r.text,
      confidence: parseConfidence(r.text),
      conceded: parseConcede(r.text),
    }));
    const last = this.turns[this.turns.length - 1];
    this.outcome = last?.conceded ? 'conceded' : 'completed';
  }

  toMarkdown(): string {
    const lines: string[] = [];
    const modeLabel = this.config.modeId.charAt(0).toUpperCase() + this.config.modeId.slice(1);

    lines.push(`# ${modeLabel} Transcript`);
    lines.push('');
    lines.push(`**Topic:** ${this.config.topic}`);
    lines.push('');

    if (this.config.constraints.trim()) {
      lines.push('**Fixed Facts:**');
      lines.push('');
      lines.push(this.config.constraints);
      lines.push('');
    }

    lines.push('**Participants:**');
    for (const role of this.config.roles) {
      lines.push(`- ${role.roleId.toUpperCase()}: ${role.modelId}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');

    let currentRound = 0;
    for (const turn of this.turns) {
      if (turn.round !== currentRound) {
        currentRound = turn.round;
        const phaseLabel = turn.phase.charAt(0).toUpperCase() + turn.phase.slice(1);
        lines.push(`## Round ${turn.round} — ${phaseLabel}`);
        lines.push('');
      }

      lines.push(`### ${turn.modelId} (${turn.roleId.toUpperCase()})`);
      lines.push('');
      lines.push(turn.text);
      lines.push('');

      const meta: string[] = [];
      if (turn.confidence !== undefined) meta.push(`Confidence: ${turn.confidence}`);
      if (turn.conceded) meta.push('Conceded');
      if (meta.length) {
        lines.push(`*${meta.join(' · ')}*`);
        lines.push('');
      }
    }

    lines.push('---');
    lines.push('');
    lines.push(
      `**Outcome:** ${this.outcome === 'conceded' ? 'Early concession' : 'Completed — all rounds finished'}`
    );

    return lines.join('\n');
  }
}
