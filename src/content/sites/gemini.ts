import { startWatching } from '../shared/watchResponse';

// MAINTENANCE: verify these selectors at gemini.google.com after site updates.
// Streaming signal: a loading spinner or the stop button.
// Response text: the last model-response container.

function isStreaming(): boolean {
  return (
    !!document.querySelector('button[aria-label="Stop response"]') ||
    !!document.querySelector('.loading-indicator') ||
    !!document.querySelector('mat-progress-bar')
  );
}

function captureResponse(): string | null {
  if (isStreaming()) return null;

  const messages = document.querySelectorAll(
    '.response-container .markdown, model-response .response-text, .model-response-text',
  );
  if (!messages.length) return null;

  const el = messages[messages.length - 1] as HTMLElement;
  return el.innerText?.trim() || el.textContent?.trim() || null;
}

startWatching({
  modelId: 'gemini',
  captureResponse,
  observeTarget: () => document.body,
  settleMs: 2000,
});
