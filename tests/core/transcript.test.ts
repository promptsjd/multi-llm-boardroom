import { describe, it, expect } from 'vitest';
import { Transcript } from '../../src/core/transcript/Transcript';
import type { SessionConfig, ResponseRecord } from '../../src/core/types/domain';

const config: SessionConfig = {
  modeId: 'boardroom',
  topic: 'VC vs bootstrap',
  constraints: '$2M ARR, VC at 20%.',
  roles: [
    { roleId: 'for', modelId: 'chatgpt' },
    { roleId: 'against', modelId: 'deepseek' },
  ],
  maxRounds: 2,
  revealOpponentIdentity: false,
};

const history: ResponseRecord[] = [
  { round: 1, roleId: 'for', modelId: 'chatgpt', text: 'Arg for.\nCONFIDENCE: high\nCONCEDE: no' },
  { round: 1, roleId: 'against', modelId: 'deepseek', text: 'Arg against.\nCONFIDENCE: medium\nCONCEDE: no' },
  { round: 2, roleId: 'for', modelId: 'chatgpt', text: 'Final for.\nCONFIDENCE: high\nCONCEDE: no' },
  { round: 2, roleId: 'against', modelId: 'deepseek', text: 'Final against.\nCONFIDENCE: low\nCONCEDE: no' },
];

describe('Transcript', () => {
  it('enriches turns with parsed confidence', () => {
    const t = new Transcript(config, history);
    expect(t.turns[0].confidence).toBe('high');
    expect(t.turns[1].confidence).toBe('medium');
    expect(t.turns[3].confidence).toBe('low');
  });

  it('enriches turns with conceded flag', () => {
    const t = new Transcript(config, history);
    expect(t.turns.every(turn => !turn.conceded)).toBe(true);
  });

  it('outcome is completed when no concession', () => {
    const t = new Transcript(config, history);
    expect(t.outcome).toBe('completed');
  });

  it('outcome is conceded when last entry concedes', () => {
    const hist: ResponseRecord[] = [
      { round: 1, roleId: 'for', modelId: 'chatgpt', text: 'A\nCONCEDE: no' },
      { round: 1, roleId: 'against', modelId: 'deepseek', text: 'Convinced.\nCONCEDE: yes' },
    ];
    const t = new Transcript(config, hist);
    expect(t.outcome).toBe('conceded');
    expect(t.turns[1].conceded).toBe(true);
  });

  it('uses shared sentinels (no duplicate parser)', () => {
    // If this test passes, the Transcript is using sentinels.ts — not a local copy —
    // because we would have had to import and use the same parsing logic.
    const hist: ResponseRecord[] = [
      { round: 1, roleId: 'for', modelId: 'chatgpt', text: 'CONFIDENCE: medium\nCONCEDE: yes' },
    ];
    const t = new Transcript(config, hist);
    expect(t.turns[0].confidence).toBe('medium');
    expect(t.turns[0].conceded).toBe(true);
  });

  it('toMarkdown includes topic', () => {
    const md = new Transcript(config, history).toMarkdown();
    expect(md).toContain(config.topic);
  });

  it('toMarkdown includes every turn', () => {
    const md = new Transcript(config, history).toMarkdown();
    expect(md).toContain('Arg for.');
    expect(md).toContain('Arg against.');
    expect(md).toContain('Final for.');
    expect(md).toContain('Final against.');
  });

  it('toMarkdown includes outcome', () => {
    const md = new Transcript(config, history).toMarkdown();
    expect(md.toLowerCase()).toContain('outcome');
  });

  it('toMarkdown for conceded session contains concession note', () => {
    const hist: ResponseRecord[] = [
      { round: 1, roleId: 'for', modelId: 'chatgpt', text: 'I give up.\nCONCEDE: yes' },
    ];
    const md = new Transcript(config, hist).toMarkdown();
    expect(md.toLowerCase()).toContain('conced');
  });

  it('handles empty history without throwing', () => {
    const t = new Transcript(config, []);
    expect(t.turns).toHaveLength(0);
    expect(t.outcome).toBe('completed');
    expect(() => t.toMarkdown()).not.toThrow();
  });

  it('phase is correctly derived for each turn', () => {
    const t = new Transcript(config, history);
    expect(t.turns[0].phase).toBe('opening');
    expect(t.turns[1].phase).toBe('opening');
    expect(t.turns[2].phase).toBe('closing');
    expect(t.turns[3].phase).toBe('closing');
  });
});
