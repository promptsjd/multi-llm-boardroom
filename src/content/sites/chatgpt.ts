import { startWatching } from '../shared/watchResponse';

console.log('[Manifest] ChatGPT content script loaded');

// MAINTENANCE: verify these selectors at chat.openai.com / chatgpt.com after site updates.
// Streaming signal: the stop button is present while the model is generating.
// Response text: last element with the assistant role attribute, inside .markdown.

function isStreaming(): boolean {
  return (
    !!document.querySelector('button[data-testid="stop-button"]') ||
    !!document.querySelector('button[aria-label="Stop streaming"]') ||
    !!document.querySelector('button[aria-label="Stop generating"]')
  );
}

function captureResponse(): string | null {
  if (isStreaming()) return null;

  const turns = document.querySelectorAll('[data-message-author-role="assistant"]');
  if (!turns.length) return null;

  const last = turns[turns.length - 1];
  const prose =
    last.querySelector('.markdown') ??
    last.querySelector('[class*="prose"]') ??
    last;

  return (prose as HTMLElement).innerText?.trim() || prose.textContent?.trim() || null;
}

startWatching({
  modelId: 'chatgpt',
  captureResponse,
  observeTarget: () => document.body,
  settleMs: 2000,
});
