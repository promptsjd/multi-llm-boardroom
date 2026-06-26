import { describe, it, expect, beforeAll } from 'vitest';
import { registerModel } from '../../src/core/models/ModelRegistry';
import { buildJudgePrompt } from '../../src/core/judge/buildJudgePrompt';
import { parseJudgeResponse } from '../../src/core/judge/parseJudgeResponse';
import type { ResponseRecord } from '../../src/core/types/domain';

beforeAll(() => {
  // Seed the registry so buildJudgePrompt can resolve display names.
  registerModel({ id: 'chatgpt', displayName: 'ChatGPT' });
  registerModel({ id: 'claude',  displayName: 'Claude'  });
});

// ---------------------------------------------------------------------------
// buildJudgePrompt
// ---------------------------------------------------------------------------

describe('buildJudgePrompt', () => {
  const history: ResponseRecord[] = [
    { round: 1, phase: 'evaluation', roleId: 'advisor-1', modelId: 'chatgpt', text: 'VERDICT: PIVOT\nSUMMARY: Niche exists.' },
    { round: 1, phase: 'evaluation', roleId: 'advisor-2', modelId: 'claude',  text: 'VERDICT: KILL\nSUMMARY: Fatally flawed.' },
  ];

  it('embeds both labelled responses in the prompt', () => {
    const prompt = buildJudgePrompt(history);
    expect(prompt).toContain('[CHATGPT]');
    expect(prompt).toContain('VERDICT: PIVOT');
    expect(prompt).toContain('[CLAUDE]');
    expect(prompt).toContain('VERDICT: KILL');
  });

  it('separates responses with a divider', () => {
    const prompt = buildJudgePrompt(history);
    expect(prompt).toContain('---');
  });

  it('includes the judge instruction text', () => {
    const prompt = buildJudgePrompt(history);
    expect(prompt).toContain('make their DISAGREEMENT legible');
  });

  it('falls back to modelId when model is not registered', () => {
    const unknown: ResponseRecord[] = [
      { round: 1, phase: 'evaluation', roleId: 'advisor-1', modelId: 'unknown-model', text: 'response' },
    ];
    const prompt = buildJudgePrompt(unknown);
    expect(prompt).toContain('[UNKNOWN-MODEL]');
  });
});

// ---------------------------------------------------------------------------
// parseJudgeResponse — realistic sample matching the demo output
// ---------------------------------------------------------------------------

const SAMPLE_JUDGE_OUTPUT = `
VERDICTS (kept separate, never merged):
ChatGPT: PIVOT 88%
Claude: KILL 92%

THE READING (one sentence):
Two models, two rejections — but the gap between PIVOT and KILL, and one assumption neither stopped to check, is where the real decision lives.

WHERE THEY AGREE (weak signal — keep this short):
- The copy-paste workflow is the core weakness
- The market is crowded; rivals already remove more friction
- Near-zero technical moat
- Monetization is weak

WHERE THEY SPLIT (the cruxes — this is the core):
SPLIT: Salvageable, or dead?
- ChatGPT's position: A niche that values "no API, no subscription" could exist and be worth chasing.
- Claude's position: Strictly inferior to one-click rivals; no niche rescues an 8-step workflow.
- TO RESOLVE: Find one real group that prefers manual/no-API enough to switch.

SPLIT: Is "no API key" a differentiator?
- ChatGPT's position: The free-account market is underserved — a genuine cost advantage to build on.
- Claude's position: No-API is table stakes; most rivals already require none.
- TO RESOLVE: Do target users name no-API as a reason they'd switch, or just expect it?

WHAT NEITHER QUESTIONED (the blind spot):
Both assumed the analysis has value if executed well. Neither asked whether people actually want documented decision rigor at all — or just a fast gut-check.

RESOLVE FIRST:
Do real users act on rigor, or do they only want reassurance? Until that's answered, every other question is premature.
`;

describe('parseJudgeResponse', () => {
  const result = parseJudgeResponse(SAMPLE_JUDGE_OUTPUT);

  describe('verdicts', () => {
    it('parses both model verdicts', () => {
      expect(result.verdicts).toHaveLength(2);
    });

    it('parses ChatGPT verdict correctly', () => {
      const chatgpt = result.verdicts.find(v => v.modelName === 'ChatGPT');
      expect(chatgpt?.verdict).toBe('PIVOT');
      expect(chatgpt?.confidence).toBe(88);
    });

    it('parses Claude verdict correctly', () => {
      const claude = result.verdicts.find(v => v.modelName === 'Claude');
      expect(claude?.verdict).toBe('KILL');
      expect(claude?.confidence).toBe(92);
    });
  });

  describe('reading', () => {
    it('captures the one-sentence reading', () => {
      expect(result.reading).toContain('gap between PIVOT and KILL');
    });
  });

  describe('agreements', () => {
    it('parses bullet list without list markers', () => {
      expect(result.agreements).toContain('The copy-paste workflow is the core weakness');
      expect(result.agreements).toContain('Near-zero technical moat');
    });

    it('strips leading dash from bullets', () => {
      for (const a of result.agreements) {
        expect(a).not.toMatch(/^[-*•]/);
      }
    });
  });

  describe('splits', () => {
    it('finds two splits', () => {
      expect(result.splits).toHaveLength(2);
    });

    it('parses first split title', () => {
      expect(result.splits[0].title).toBe('Salvageable, or dead?');
    });

    it('parses positions for first split', () => {
      const s = result.splits[0];
      expect(s.positions).toHaveLength(2);
      expect(s.positions[0].modelName).toBe('ChatGPT');
      expect(s.positions[0].position).toContain('niche');
      expect(s.positions[1].modelName).toBe('Claude');
      expect(s.positions[1].position).toContain('Strictly inferior');
    });

    it('parses TO RESOLVE for first split', () => {
      expect(result.splits[0].toResolve).toContain('one real group');
    });

    it('parses second split', () => {
      expect(result.splits[1].title).toBe('Is "no API key" a differentiator?');
      expect(result.splits[1].toResolve).toContain('reason they\'d switch');
    });
  });

  describe('blindSpot', () => {
    it('captures the blind spot paragraph', () => {
      expect(result.blindSpot).toContain('documented decision rigor');
    });
  });

  describe('resolveFirst', () => {
    it('captures the resolve-first paragraph', () => {
      expect(result.resolveFirst).toContain('act on rigor');
    });
  });

  describe('edge cases', () => {
    it('returns empty arrays and strings for completely empty input', () => {
      const empty = parseJudgeResponse('');
      expect(empty.verdicts).toEqual([]);
      expect(empty.agreements).toEqual([]);
      expect(empty.splits).toEqual([]);
      expect(empty.reading).toBe('');
      expect(empty.blindSpot).toBe('');
      expect(empty.resolveFirst).toBe('');
    });

    it('handles missing optional confidence number', () => {
      const noConf = parseJudgeResponse('VERDICTS:\nGemini: GO\n');
      expect(noConf.verdicts[0].verdict).toBe('GO');
      expect(noConf.verdicts[0].confidence).toBeUndefined();
    });

    it('ignores instruction lines in parens inside agreement section', () => {
      const withInstruction = parseJudgeResponse(
        'WHERE THEY AGREE:\n- Real point\n(Do not pad. This section is the least important.)\n'
      );
      expect(withInstruction.agreements).toEqual(['Real point']);
    });
  });
});
