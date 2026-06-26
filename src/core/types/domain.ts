export type Phase = string;
export type RoleId = string;
export type Outcome = 'completed' | 'conceded';

export interface ModelDef {
  id: string;
  displayName: string;
  homepageUrl?: string;
  urlPatterns?: string[];
}

export interface RoleAssignment {
  roleId: RoleId;
  modelId: string;
}

export interface SessionConfig {
  modeId: string;
  topic: string;
  constraints: string;
  roles: RoleAssignment[];
  maxRounds: number;
  revealOpponentIdentity: boolean;
  judgeModelId?: string;
}

export interface ResponseRecord {
  round: number;
  phase?: Phase;
  roleId: RoleId;
  modelId: string;
  text: string;
}

export interface Turn {
  round: number;
  phase: Phase;
  roleId: RoleId;
  modelId: string;
}

export interface EngineSnapshot {
  version: 1;
  config: SessionConfig;
  history: ResponseRecord[];
}
