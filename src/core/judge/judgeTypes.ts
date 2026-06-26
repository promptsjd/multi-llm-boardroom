export type JudgeVerdict = 'GO' | 'PIVOT' | 'KILL';

export interface JudgeModelVerdict {
  modelName: string;
  verdict: JudgeVerdict;
  confidence?: number;
}

export interface JudgeSplitPosition {
  modelName: string;
  position: string;
}

export interface JudgeSplit {
  title: string;
  positions: JudgeSplitPosition[];
  toResolve: string;
}

export interface JudgeResult {
  verdicts: JudgeModelVerdict[];
  reading: string;
  agreements: string[];
  splits: JudgeSplit[];
  blindSpot: string;
  resolveFirst: string;
  rawText: string;
}
