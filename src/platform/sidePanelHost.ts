// Composition root: registers modes/models, wires adapters, mounts the UI.
// This is the only file permitted to import from both platform and ui.

import '../core/modes/index';
import '../core/models/index';
import { listModels } from '../core/models/ModelRegistry';

import { ChromeClipboardAdapter } from './adapters/ChromeClipboardAdapter';
import { ChromeStorageAdapter } from './adapters/ChromeStorageAdapter';
import { ChromeDownloadAdapter } from './adapters/ChromeDownloadAdapter';
import { ChromeResponseListenerAdapter } from './adapters/ChromeResponseListenerAdapter';
import { SessionViewModel } from '../ui/viewmodel/SessionViewModel';
import { renderSetupScreen } from '../ui/components/setupScreen';
import { renderRunScreen } from '../ui/components/runScreen';

const vm = new SessionViewModel(
  new ChromeClipboardAdapter(),
  new ChromeStorageAdapter(),
  new ChromeDownloadAdapter(),
  new ChromeResponseListenerAdapter(),
);

// URL patterns come from ModelDef.urlPatterns — must match manifest.json content_scripts.
const MODEL_URL_PATTERNS: Record<string, string[]> = Object.fromEntries(
  listModels()
    .filter(m => m.urlPatterns?.length)
    .map(m => [m.id, m.urlPatterns!]),
);

async function injectContentScripts(modelIds: string[]): Promise<void> {
  for (const modelId of modelIds) {
    const patterns = MODEL_URL_PATTERNS[modelId];
    if (!patterns) continue;
    for (const pattern of patterns) {
      let tabs: chrome.tabs.Tab[];
      try {
        tabs = await chrome.tabs.query({ url: pattern });
      } catch {
        continue;
      }
      for (const tab of tabs) {
        if (!tab.id) continue;
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: [`content/${modelId}.js`],
          });
        } catch {
          // Tab may not be accessible (e.g. chrome:// pages, cross-origin frames).
        }
      }
    }
  }
}

function showCopiedToast(message = 'Prompt copied — paste to model'): void {
  const existing = document.getElementById('copy-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'copy-toast';
  toast.textContent = message;
  toast.className = 'copy-toast';
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 5000);
}

let lastScreen: string | null = null;
let lastJudgeState: string | null = null;

function render(): void {
  const app = document.getElementById('app')!;
  const state = vm.getState();

  // When a session first goes live, inject content scripts into any already-open
  // LLM tabs so the user doesn't have to refresh them manually.
  if (state.screen === 'running' && lastScreen !== 'running' && state.config) {
    const modelIds = [...new Set([
      ...state.config.roles.map(r => r.modelId),
      ...(state.config.judgeModelId ? [state.config.judgeModelId] : []),
    ])];
    void injectContentScripts(modelIds);
  }

  // When advisors complete and the screen transitions to complete, auto-copy the
  // judge prompt — same event that drives the advisor prompt copy at session start.
  if (state.screen === 'complete' && lastScreen === 'running' && state.config?.judgeModelId) {
    const name = state.config.judgeModelId;
    vm.copyJudgePrompt().then(ok => {
      if (ok) showCopiedToast(`Judge prompt copied — paste into ${name}`);
    });
  }

  lastScreen = state.screen;

  if (state.screen === 'setup') {
    renderSetupScreen(app, config => vm.startSession(config), state.error);
    return;
  }

  renderRunScreen(
    app,
    state,
    (roleId, text) => vm.submitResponse(roleId, text),
    () => vm.exportTranscript(),
    () => vm.resetSession(),
    () => vm.copyJudgePrompt().then(ok => { if (ok) showCopiedToast('Copied — paste into any model, then paste the result back'); }),
    text => vm.submitJudgeResponse(text),
    () => vm.copyPrompt().then(() => showCopiedToast()),
  );

  if (vm.consumeAutoCopy()) {
    vm.copyPrompt().then(() => showCopiedToast());
  }

  if (vm.consumeJudgeAutoCopy()) {
    vm.copyJudgePrompt().then(ok => {
      if (ok) showCopiedToast('Judge prompt copied — paste into your chosen model');
    });
  }

  // Scroll the judge result into view the first time it appears.
  if (state.judgeState === 'done' && lastJudgeState !== 'done') {
    const judgeEl = app.querySelector<HTMLElement>('#judge-result');
    if (judgeEl) judgeEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  lastJudgeState = state.judgeState;
}

vm.onChange(render);

document.addEventListener('DOMContentLoaded', () => {
  vm.init().then(render);
});
