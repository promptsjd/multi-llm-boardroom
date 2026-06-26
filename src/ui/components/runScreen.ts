import type { ViewState } from '../viewmodel/SessionViewModel';
import type { SessionConfig } from '../../core/types/domain';
import type { TranscriptTurn } from '../../core/transcript/Transcript';
import { escapeHtml } from '../utils/escape';
import { getModel } from '../../core/models/ModelRegistry';
import { renderJudgeResult } from './judgeView';

function phaseLabel(phase: string): string {
  return phase.charAt(0).toUpperCase() + phase.slice(1);
}

function advisorNumFromRoleId(roleId: string): number {
  const m = roleId.match(/^advisor-(\d+)$/);
  return m ? parseInt(m[1], 10) : 0;
}

function safeDisplayName(modelId: string): string {
  try { return getModel(modelId).displayName; } catch { return modelId; }
}

function advisorLabel(_config: SessionConfig, roleId: string, modelId: string): string {
  const name = safeDisplayName(modelId);
  const n = advisorNumFromRoleId(roleId);
  return n > 0 ? `Advisor ${n} — ${name}` : name;
}

function renderHistory(turns: TranscriptTurn[], config: SessionConfig | null): string {
  if (!turns.length) return '<p class="empty-transcript">No responses yet.</p>';

  return turns.map((t) => {
    const meta = t.confidence
      ? `<div class="turn-meta">Confidence: ${t.confidence}${t.conceded ? ' · Conceded' : ''}</div>`
      : (t.conceded ? '<div class="turn-meta">Conceded</div>' : '');

    const label = config ? advisorLabel(config, t.roleId, t.modelId) : t.modelId;

    return `
      <div class="turn turn-${t.roleId}">
        <button class="turn-header">
          <span class="turn-model">${escapeHtml(label)}</span>
          <span class="turn-phase">Round ${t.round} · ${phaseLabel(t.phase)}</span>
          <span class="turn-chevron">&#9654;</span>
        </button>
        <div class="turn-body">
          <div class="turn-text">${escapeHtml(t.text)}</div>
          ${meta}
        </div>
      </div>
    `;
  }).join('');
}

function wireTranscript(container: Element): void {
  const section = container.querySelector('.transcript-section');
  if (!section) return;
  section.addEventListener('click', e => {
    const header = (e.target as Element).closest('.turn-header');
    if (!header) return;
    header.closest('.turn')?.classList.toggle('turn-open');
  });
}


function renderJudgeSection(state: ViewState): string {
  if (state.judgeResult) {
    return `
      <div class="judge-entry" id="judge-result">
        <div class="judge-label" style="margin-bottom:12px;">
          The Judge <span class="judge-tag">synthesis</span>
        </div>
        ${renderJudgeResult(state.judgeResult)}
      </div>
    `;
  }

  if (state.judgeState === 'waiting') {
    const judgeModelName = state.config?.judgeModelId
      ? safeDisplayName(state.config.judgeModelId)
      : 'Judge';
    const captured = state.judgeCapturedText ?? '';
    const detailsOpen = captured ? 'open' : '';
    const captureNotice = captured
      ? `<p class="copy-hint" style="color:var(--secondary);">Response captured — verify it below and click Show Analysis.</p>`
      : `<div class="capture-status" style="margin-top:8px;"><span class="capture-dot"></span>Watching for ${escapeHtml(judgeModelName)}'s synthesis&hellip;</div>`;
    return `
      <div class="judge-entry">
        <div class="judge-entry-header">
          <span class="judge-entry-title">The Judge</span>
        </div>
        <button id="copy-judge-btn" class="btn-primary">Copy Judge Prompt</button>
        <p class="copy-hint">Paste into ${escapeHtml(judgeModelName)} — response will be captured automatically.</p>
        ${captureNotice}
        <details class="manual-fallback" style="margin-top:8px;" ${detailsOpen}>
          <summary>${captured ? 'Review captured response' : 'Not captured? Paste manually'}</summary>
          <div class="field">
            <textarea id="judge-input" rows="6" placeholder="Paste the model's synthesis here…"></textarea>
          </div>
          <button id="submit-judge-btn" class="btn-primary">Show Analysis</button>
        </details>
      </div>
    `;
  }

  return `
    <div class="judge-entry">
      <div class="judge-entry-header">
        <span class="judge-entry-title">The Judge</span>
        <span class="judge-entry-sub">Copy both responses as a synthesis prompt, paste into any model, then paste the result back.</span>
      </div>
      <button id="copy-judge-btn" class="btn-secondary">Copy for Analysis</button>
      <div class="judge-paste-area">
        <label class="judge-paste-label" for="judge-input">Paste the judge's response</label>
        <textarea id="judge-input" rows="6" placeholder="Paste the model's synthesis here…"></textarea>
        <button id="submit-judge-btn" class="btn-primary">Show Analysis</button>
      </div>
    </div>
  `;
}

export function renderRunScreen(
  container: HTMLElement,
  state: ViewState,
  onSubmit: (roleId: string, text: string) => void,
  onExport: () => void,
  onReset: () => void,
  onCopyJudge: () => void,
  onSubmitJudge: (text: string) => void,
  onCopyPrompt: () => void,
): void {
  const config = state.config!;
  const modeLabel = 'Boardroom';

  if (state.screen === 'complete') {
    container.innerHTML = `
      <div class="screen run-screen">
        <div class="run-header complete">
          <span class="complete-label">${modeLabel} complete</span>
          <span class="outcome-badge ${state.outcome}">${state.outcome === 'conceded' ? 'Early concession' : 'All advisors responded'}</span>
        </div>

        <div class="action-row">
          <button id="export-btn" class="btn-primary">Export Markdown</button>
          <button id="reset-btn" class="btn-secondary">New ${modeLabel}</button>
        </div>

        ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ''}

        ${renderJudgeSection(state)}

        <div class="transcript-section">
          <h2 class="transcript-title">Transcript</h2>
          ${renderHistory(state.history, config)}
        </div>
      </div>
    `;

    container.querySelector('#export-btn')!.addEventListener('click', onExport);
    container.querySelector('#reset-btn')!.addEventListener('click', onReset);

    // Populate the textarea via .value (not innerHTML) so newlines are preserved.
    // escapeHtml converts \n → <br>, which renders as literal "<br>" inside a textarea.
    const judgeTextarea = container.querySelector<HTMLTextAreaElement>('#judge-input');
    if (judgeTextarea && state.judgeCapturedText) {
      judgeTextarea.value = state.judgeCapturedText;
    }

    container.querySelector('#copy-judge-btn')?.addEventListener('click', onCopyJudge);
    container.querySelector('#submit-judge-btn')?.addEventListener('click', () => {
      const text = container.querySelector<HTMLTextAreaElement>('#judge-input')?.value ?? '';
      if (text.trim()) onSubmitJudge(text);
    });

    wireTranscript(container);
    return;
  }

  // Running screen — all advisors in the current round are active simultaneously
  const turns = state.activeTurns;
  const firstTurn = turns[0]!;
  const roundLabel = `Round ${firstTurn.round}`;

  const captureRows = turns.map(t => {
    const label = advisorLabel(config, t.roleId, t.modelId);
    const safeRoleId = escapeHtml(t.roleId);
    return `
      <div class="capture-row">
        <div class="capture-status">
          <span class="capture-dot"></span>
          Watching for ${escapeHtml(label)}&hellip;
        </div>
        <details class="manual-fallback">
          <summary>Not captured? Paste manually</summary>
          <div class="field">
            <textarea data-role-id="${safeRoleId}" rows="5" placeholder="Paste ${escapeHtml(label)}'s response…"></textarea>
          </div>
          <button class="btn-primary submit-manual-btn" data-role-id="${safeRoleId}">Submit</button>
        </details>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="screen run-screen">
      <div class="run-header">
        <div class="turn-info">
          <span class="round-label">${roundLabel}</span>
          <span class="phase-label">${phaseLabel(firstTurn.phase)}</span>
        </div>
      </div>

      <button id="copy-prompt-btn" class="btn-secondary">Copy Prompt</button>

      ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ''}

      <div class="capture-grid">${captureRows}</div>

      <button id="reset-btn" class="btn-ghost">Abandon ${modeLabel.toLowerCase()}</button>

      <div class="transcript-section">
        <h2 class="transcript-title">Transcript so far</h2>
        ${renderHistory(state.history, config)}
      </div>
    </div>
  `;

  container.querySelector('#copy-prompt-btn')!.addEventListener('click', onCopyPrompt);

  container.querySelectorAll<HTMLButtonElement>('.submit-manual-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const roleId = btn.dataset.roleId!;
      const textarea = container.querySelector<HTMLTextAreaElement>(`textarea[data-role-id="${roleId}"]`);
      const text = textarea?.value ?? '';
      if (text.trim()) onSubmit(roleId, text);
    });
  });

  container.querySelector('#reset-btn')!.addEventListener('click', () => {
    if (confirm(`Abandon the current ${modeLabel.toLowerCase()}? This cannot be undone.`)) onReset();
  });

  wireTranscript(container);
}
