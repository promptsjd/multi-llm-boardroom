import type { SessionConfig } from '../../core/types/domain';
import { listModels } from '../../core/models/ModelRegistry';

export function renderSetupScreen(
  container: HTMLElement,
  onStart: (config: SessionConfig) => void,
  error?: string | null,
): void {
  renderBoardroomSetup(container, onStart, error);
}

function renderBoardroomSetup(container: HTMLElement, onStart: (config: SessionConfig) => void, error?: string | null): void {
  const models = listModels();
  const modelOptions = `<option value="">Select model…</option>` +
    models.map(m => `<option value="${m.id}">${m.displayName}</option>`).join('');

  container.innerHTML = `
    <div class="screen setup-screen">
      <h1 class="app-title">Boardroom</h1>
      ${error ? `<div class="error">${error}</div>` : ''}
      <p class="mode-description">Put your idea in front of a room of AI advisors.</p>
      <p class="mode-meta">Single round · independent verdicts · no debate</p>

      <div class="field">
        <label for="topic">Idea, decision, or problem</label>
        <textarea id="topic" rows="4" placeholder="Describe your idea, business concept, strategy, or problem…"></textarea>
      </div>

      <div class="field">
        <label for="constraints">Context <span class="label-optional">(optional)</span></label>
        <small>Any background, constraints, or assumptions the advisors should know.</small>
        <textarea id="constraints" rows="3" placeholder="e.g. target market, existing resources, key constraints…"></textarea>
      </div>

      <div class="field narrow">
        <label for="advisor-count">Number of advisors</label>
        <small>Pick at least 2.</small>
        <select id="advisor-count">
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4">4</option>
        </select>
      </div>

      <div id="advisor-selectors">
        <div class="field" id="advisor-1-field">
          <label for="advisor-1">Advisor 1</label>
          <select id="advisor-1">${modelOptions}</select>
        </div>
        <div class="field" id="advisor-2-field">
          <label for="advisor-2">Advisor 2</label>
          <select id="advisor-2">${modelOptions}</select>
        </div>
        <div class="field hidden" id="advisor-3-field">
          <label for="advisor-3">Advisor 3</label>
          <select id="advisor-3">${modelOptions}</select>
        </div>
        <div class="field hidden" id="advisor-4-field">
          <label for="advisor-4">Advisor 4</label>
          <select id="advisor-4">${modelOptions}</select>
        </div>
      </div>

      <div class="field">
        <label for="judge-model">Judge <span class="label-optional">(optional)</span></label>
        <small>After all advisors respond, the judge synthesises disagreements. Leave blank to paste manually.</small>
        <select id="judge-model">
          <option value="">None — I'll paste manually</option>
          ${modelOptions}
        </select>
      </div>

      <div id="setup-error" class="error hidden"></div>

      <button id="start-btn" class="btn-primary">Start Boardroom</button>
    </div>
  `;

  const countSelect = container.querySelector<HTMLSelectElement>('#advisor-count')!;
  const field3 = container.querySelector<HTMLElement>('#advisor-3-field')!;
  const field4 = container.querySelector<HTMLElement>('#advisor-4-field')!;

  function updateAdvisorVisibility(): void {
    const count = parseInt(countSelect.value, 10);
    field3.classList.toggle('hidden', count < 3);
    field4.classList.toggle('hidden', count < 4);
  }
  countSelect.addEventListener('change', updateAdvisorVisibility);

  container.querySelector('#start-btn')!.addEventListener('click', () => {
    const topic = (container.querySelector<HTMLTextAreaElement>('#topic')!).value.trim();
    const constraints = (container.querySelector<HTMLTextAreaElement>('#constraints')!).value.trim();
    const count = parseInt(countSelect.value, 10);
    const errorEl = container.querySelector<HTMLDivElement>('#setup-error')!;

    if (!topic) { showError(errorEl, 'Please describe your idea.'); return; }

    const roles: SessionConfig['roles'] = [];
    for (let i = 1; i <= count; i++) {
      const modelId = (container.querySelector<HTMLSelectElement>(`#advisor-${i}`)!).value;
      if (!modelId) { showError(errorEl, `Please select a model for Advisor ${i}.`); return; }
      roles.push({ roleId: `advisor-${i}`, modelId });
    }

    const judgeModelId = (container.querySelector<HTMLSelectElement>('#judge-model')!).value || undefined;

    errorEl.classList.add('hidden');

    onStart({
      modeId: 'boardroom',
      topic,
      constraints,
      roles,
      maxRounds: 1,
      revealOpponentIdentity: false,
      judgeModelId,
    });
  });
}

function showError(el: HTMLElement, msg: string): void {
  el.textContent = msg;
  el.classList.remove('hidden');
}
