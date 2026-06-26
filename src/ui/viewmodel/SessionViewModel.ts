import type { ClipboardPort } from '../../core/ports/ClipboardPort';
import type { StoragePort } from '../../core/ports/StoragePort';
import type { ExportPort } from '../../core/ports/ExportPort';
import type { ResponseListenerPort } from '../../core/ports/ResponseListenerPort';
import type { SessionConfig, Turn, Outcome } from '../../core/types/domain';
import type { TranscriptTurn } from '../../core/transcript/Transcript';
import type { JudgeResult } from '../../core/judge/judgeTypes';
import { SessionEngine } from '../../core/engine/SessionEngine';
import { getMode } from '../../core/modes/ModeRegistry';
import { migrateSnapshot } from '../../core/migrations';
import { buildJudgePrompt } from '../../core/judge/buildJudgePrompt';
import { parseJudgeResponse } from '../../core/judge/parseJudgeResponse';
import { STORAGE_KEYS } from '../../config/storageKeys';

export type Screen = 'setup' | 'running' | 'complete';
export type JudgeState = 'idle' | 'waiting' | 'done';

export interface ViewState {
  screen: Screen;
  activeTurns: Turn[];
  config: SessionConfig | null;
  history: TranscriptTurn[];
  outcome: Outcome | null;
  judgeState: JudgeState;
  judgeResult: JudgeResult | null;
  judgeCapturedText: string | null;
  error: string | null;
}

export class SessionViewModel {
  private engine: SessionEngine | null = null;
  private listeners: Array<() => void> = [];
  private error: string | null = null;
  private autoCopyPending = false;
  private judgeAutoCopyPending = false;
  private judgeState: JudgeState = 'idle';
  private judgeResult: JudgeResult | null = null;
  private judgeCapturedText: string | null = null;

  constructor(
    private readonly clipboard: ClipboardPort,
    private readonly storage: StoragePort,
    private readonly exportPort: ExportPort,
    private readonly responseListener: ResponseListenerPort,
  ) {}

  async init(): Promise<void> {
    try {
      const raw = await this.storage.load<unknown>(STORAGE_KEYS.SESSION);
      const snapshot = migrateSnapshot(raw);
      if (snapshot) {
        const mode = getMode(snapshot.config.modeId);
        this.engine = SessionEngine.rehydrate(snapshot, mode);
      }
    } catch {
      this.engine = null;
    }

    this.responseListener.onResponse((modelId, text) => {
      // Judge response: fires after boardroom is complete.
      if (this.judgeState === 'waiting') {
        const judgeModelId = this.engine?.snapshot().config.judgeModelId;
        if (judgeModelId === modelId) {
          this.receiveJudgeResponse(text);
          return;
        }
      }

      // Advisor response: fires during the running session.
      if (!this.engine || this.engine.isComplete()) return;
      const match = this.engine.activeTurns().find(t => t.modelId === modelId);
      if (!match) return;
      void this.submitResponse(match.roleId, text);
    });

    this.notify();
  }

  async startSession(config: SessionConfig): Promise<void> {
    try {
      const mode = getMode(config.modeId);
      this.engine = SessionEngine.start(config, mode);
      await this.persist();
      this.error = null;
      this.judgeState = 'idle';
      this.judgeResult = null;
      this.judgeCapturedText = null;
      this.autoCopyPending = true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      console.error('[SessionViewModel] startSession failed:', e);
    }
    this.notify();
  }

  async copyPrompt(): Promise<void> {
    if (!this.engine || this.engine.isComplete()) return;
    try {
      await this.clipboard.write(this.engine.buildCurrentPrompt());
    } catch {
      // Clipboard write requires the panel to be focused. Silently swallow —
      // the running screen exposes a Copy Prompt button as the reliable path.
    }
  }

  async submitResponse(roleId: string, text: string): Promise<void> {
    if (!this.engine || this.engine.isComplete()) return;
    try {
      const prevRound = this.engine.currentTurn()?.round ?? 0;
      this.engine.submitResponse(roleId, text.trim());
      await this.persist();
      this.error = null;

      if (this.engine.isComplete()) {
        if (this.engine.snapshot().config.judgeModelId) {
          this.judgeState = 'waiting';
          this.judgeAutoCopyPending = true;
        }
      } else {
        const nextRound = this.engine.currentTurn()?.round ?? 0;
        // Only auto-copy when the round advances. Parallel advisors within the
        // same round share the same prompt — it was already copied at round start.
        if (nextRound > prevRound) this.autoCopyPending = true;
      }
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
    }
    this.notify();
  }

  consumeAutoCopy(): boolean {
    const pending = this.autoCopyPending;
    this.autoCopyPending = false;
    return pending;
  }

  consumeJudgeAutoCopy(): boolean {
    const pending = this.judgeAutoCopyPending;
    this.judgeAutoCopyPending = false;
    return pending;
  }

  async copyJudgePrompt(): Promise<boolean> {
    if (!this.engine) return false;
    try {
      const prompt = buildJudgePrompt(this.engine.snapshot().history);
      await this.clipboard.write(prompt);
      return true;
    } catch {
      // Requires panel focus. Complete screen shows a Copy Again button.
      return false;
    }
  }

  private receiveJudgeResponse(text: string): void {
    const cleaned = text.trim().replace(/<br\s*\/?>/gi, '\n');
    // Only pre-populate when the text genuinely looks like a judge synthesis.
    // Content scripts on all five sites can fire early (stale streaming detection)
    // and send a partial or advisor-format response — silently ignore those so the
    // user falls back to manual paste rather than seeing garbage in the textarea.
    const looksLikeJudge =
      /verdicts?/i.test(cleaned) ||
      /where they (agree|split|differ)/i.test(cleaned) ||
      /blind.?spot/i.test(cleaned) ||
      /resolve first/i.test(cleaned) ||
      /the reading/i.test(cleaned);
    if (!looksLikeJudge) return;

    this.submitJudgeResponse(cleaned);
  }

  submitJudgeResponse(text: string): void {
    try {
      this.judgeResult = parseJudgeResponse(text.trim());
      this.judgeState = 'done';
      this.judgeCapturedText = null;
      this.error = null;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
    }
    this.notify();
  }

  async exportTranscript(): Promise<void> {
    if (!this.engine) return;
    try {
      const transcript = this.engine.transcript();
      const date = new Date().toISOString().slice(0, 10);
      const modeId = this.engine.snapshot().config.modeId;
      await this.exportPort.saveMarkdown(`${modeId}-${date}.md`, transcript.toMarkdown());
      this.error = null;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
    }
    this.notify();
  }

  async resetSession(): Promise<void> {
    this.engine = null;
    this.error = null;
    this.judgeState = 'idle';
    this.judgeResult = null;
    this.judgeCapturedText = null;
    this.judgeAutoCopyPending = false;
    await this.storage.save(STORAGE_KEYS.SESSION, null);
    this.notify();
  }

  getState(): ViewState {
    if (!this.engine) {
      return { screen: 'setup', activeTurns: [], config: null, history: [], outcome: null, judgeState: 'idle', judgeResult: null, judgeCapturedText: null, error: this.error };
    }
    const snap = this.engine.snapshot();
    const transcript = this.engine.transcript();
    if (this.engine.isComplete()) {
      return {
        screen: 'complete',
        activeTurns: [],
        config: snap.config,
        history: transcript.turns,
        outcome: transcript.outcome,
        judgeState: this.judgeState,
        judgeResult: this.judgeResult,
        judgeCapturedText: this.judgeCapturedText,
        error: this.error,
      };
    }
    return {
      screen: 'running',
      activeTurns: this.engine.activeTurns(),
      config: snap.config,
      history: transcript.turns,
      outcome: null,
      judgeState: 'idle',
      judgeResult: null,
      judgeCapturedText: null,
      error: this.error,
    };
  }

  onChange(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  private notify(): void {
    for (const cb of this.listeners) {
      try {
        cb();
      } catch (e) {
        console.error('[SessionViewModel] listener threw:', e);
      }
    }
  }

  private async persist(): Promise<void> {
    if (!this.engine) return;
    await this.storage.save(STORAGE_KEYS.SESSION, this.engine.snapshot());
  }
}
